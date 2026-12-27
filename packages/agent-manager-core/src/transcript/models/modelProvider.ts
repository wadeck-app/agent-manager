import { open, readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { getErrorMessage } from '#util/errors.js';
import { LAUNCHABLE, MODEL_TABLE, parseModelId } from './models.js';
import type { LaunchModelChoice } from './models.js';
import { resolveProjectsDir } from '../read/transcriptPath.js';

/*
 * Which provider serves the models of this machine, found WITHOUT calling a model, and the older model versions that are safe to offer for it (#190, D57).
 * Every rule is recorded in research/model-versions.md ("Provider detection rules"); a rule that needs a real call is not implemented. Only the provider
 * flags are ever echoed: no other env value, no token, no content of settings.json leaves this file.
 */

export type ModelProviderKind = 'bedrock' | 'vertex' | 'foundry' | 'unknown';

export interface ProviderDetection {
  kind: ModelProviderKind;
  /** What was read and what it said, one line each (flag names and the kind they mean, never a value other than a provider flag). */
  evidence: string[];
}

export interface ProviderSignals {
  /** The env of the process that starts `claude` (the daemon). */
  env: Record<string, string | undefined>;
  /** The `env` block of ~/.claude/settings.json; undefined when the file or the block is absent. */
  settingsEnv?: Record<string, unknown> | undefined;
  /** Why settings.json could not be used (one sentence); becomes evidence. */
  settingsProblem?: string | undefined;
  /** Model ids of recent transcripts, newest first. */
  observedIds: readonly string[];
  /** Why the transcripts could not be read (one sentence); becomes evidence. */
  observedProblem?: string | undefined;
}

const FLAGS: ReadonlyArray<{ name: string; kind: Exclude<ModelProviderKind, 'unknown'> }> = [
  { name: 'CLAUDE_CODE_USE_BEDROCK', kind: 'bedrock' },
  { name: 'CLAUDE_CODE_USE_VERTEX', kind: 'vertex' },
  { name: 'CLAUDE_CODE_USE_FOUNDRY', kind: 'foundry' },
];

const TRUTHY = ['1', 'true', 'yes', 'on'];
const FALSY = ['', '0', 'false', 'no', 'off'];

/** Bedrock spells `<geo>.anthropic.<model>` (or `anthropic.<model>`), Vertex `<model>@YYYYMMDD`; a bare id is spelled the same on the first-party API, Bedrock and gateways. */
function kindOfId(id: string): 'bedrock' | 'vertex' | undefined {
  if (/^(?:[a-z]{2,6}\.)?anthropic\./i.test(id)) {
    return 'bedrock';
  }
  return /@\d{8}(?:\[[12]m\])?$/.test(id) ? 'vertex' : undefined;
}

export function detectModelProvider(signals: ProviderSignals): ProviderDetection {
  const evidence: string[] = [];
  const flagged = new Set<Exclude<ModelProviderKind, 'unknown'>>();
  let unreadable = false;
  const sources: ReadonlyArray<{ label: string; values: Record<string, unknown> | undefined }> = [
    { label: 'daemon environment', values: signals.env },
    { label: 'env block of ~/.claude/settings.json', values: signals.settingsEnv },
  ];
  for (const source of sources) {
    for (const flag of FLAGS) {
      const raw = source.values?.[flag.name];
      if (raw === undefined) {
        continue;
      }
      const text = typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean' ? String(raw).trim().toLowerCase() : undefined;
      if (text !== undefined && TRUTHY.includes(text)) {
        flagged.add(flag.kind);
        evidence.push(`${flag.name} is on in the ${source.label}: ${flag.kind}`);
      } else if (text !== undefined && FALSY.includes(text)) {
        evidence.push(`${flag.name} is off in the ${source.label}`);
      } else {
        unreadable = true;
        evidence.push(`${flag.name} in the ${source.label} has a value that is not 1, true, 0 or false`);
      }
    }
  }
  if (signals.settingsProblem !== undefined) {
    evidence.push(signals.settingsProblem);
  }
  if (signals.observedProblem !== undefined) {
    evidence.push(signals.observedProblem);
  }
  const fromTranscripts = new Set<'bedrock' | 'vertex'>();
  for (const id of signals.observedIds) {
    const kind = kindOfId(id);
    if (kind !== undefined) {
      fromTranscripts.add(kind);
    }
  }
  if (fromTranscripts.size > 0) {
    evidence.push(`recent transcripts carry ${[...fromTranscripts].join(' and ')}-form model ids`);
  }

  if (unreadable) {
    return { kind: 'unknown', evidence };
  }
  if (flagged.size > 1) {
    evidence.push(`conflict: ${[...flagged].join(' and ')} are both on`);
    return { kind: 'unknown', evidence };
  }
  const [flag] = [...flagged];
  if (flag !== undefined) {
    if (fromTranscripts.size > 0 && !(fromTranscripts.size === 1 && fromTranscripts.has(flag as 'bedrock' | 'vertex'))) {
      evidence.push(`conflict: the flag says ${flag}, the transcripts say ${[...fromTranscripts].join(' and ')}`);
      return { kind: 'unknown', evidence };
    }
    return { kind: flag, evidence };
  }
  if (fromTranscripts.size > 1) {
    evidence.push('conflict: the transcripts mix Bedrock and Vertex ids');
    return { kind: 'unknown', evidence };
  }
  const [seen] = [...fromTranscripts];
  if (seen !== undefined) {
    return { kind: seen, evidence };
  }
  evidence.push('no provider flag and no provider-specific model id: the first-party API cannot be told from a gateway, so it is not assumed');
  return { kind: 'unknown', evidence };
}

const SET_FLAG_FIX = 'set CLAUDE_CODE_USE_BEDROCK=1 (or CLAUDE_CODE_USE_VERTEX=1) in the environment of the daemon (then restart it: agent-manager stop, agent-manager start --detach) or in the env block of ~/.claude/settings.json';

/** Why no older version is offered (empty when some are), with the way out. */
function whyNoOlderVersions(kind: ModelProviderKind): string {
  switch (kind) {
    case 'bedrock':
      return 'Older versions (Haiku 4.5, Sonnet 4.x, Opus 4.x) need the exact Bedrock id with its region (us.anthropic....), and no recent transcript carries one. None is offered until a recent transcript of a session that used that model on this account shows its id: the region prefix cannot be guessed.';
    case 'vertex':
      return 'Provider: Google Vertex AI. Older versions need a Vertex id (model@date) that has not been verified for this tool, so none is offered.';
    case 'foundry':
      return 'Provider: Azure Foundry. Older versions need a Foundry deployment id that has not been verified for this tool, so none is offered.';
    case 'unknown':
      return `Older versions (Haiku 4.5, Sonnet 4.x, Opus 4.x) have a different id on each provider, so none is offered: provider unknown: ${SET_FLAG_FIX}.`;
  }
}

/** The offered older versions and the sentence that says why there are none (the tooltip of the Model field). */
export function olderVersionChoices(detection: Pick<ProviderDetection, 'kind'>, observedIds: readonly string[]): { choices: LaunchModelChoice[]; note: string } {
  if (detection.kind === 'bedrock') {
    const choices: LaunchModelChoice[] = [];
    for (const row of MODEL_TABLE) {
      if (LAUNCHABLE.test(row.canonical)) {
        continue;
      }
      const found = observedIds.map((id) => id.replace(/\[[12]m\]$/, '')).find((id) => /^[a-z]{2,6}\.anthropic\./i.test(id) && parseModelId(id).canonical === row.canonical);
      if (found !== undefined) {
        choices.push({
          value: found,
          label: `${row.name} (Bedrock id)`,
          hint: `Exact Bedrock id ${found}, seen in your recent transcripts. Refused at the first message if your account does not serve it.`,
        });
      }
    }
    return { choices, note: choices.length > 0 ? '' : whyNoOlderVersions('bedrock') };
  }
  return { choices: [], note: whyNoOlderVersions(detection.kind) };
}

export interface ObservedIdsOptions {
  projectsDir: string;
  /** Newest transcripts read. Default 40. */
  maxFiles?: number;
  /** Bytes read at the end of each. Default 256 KB. */
  tailBytes?: number;
}

const ID_SHAPE = /^[A-Za-z0-9][A-Za-z0-9_.:@/[\]-]{0,255}$/;

/**
 * The model ids (`message.model` and `requestedModel`) of the newest transcripts, newest file first, last occurrence first inside a file, without duplicates.
 * Throws an Error with the fix when the projects folder cannot be listed; a file that cannot be read is skipped (it is one transcript among many).
 */
export async function readObservedModelIds(options: ObservedIdsOptions): Promise<string[]> {
  const maxFiles = options.maxFiles ?? 40;
  const tailBytes = options.tailBytes ?? 262_144;
  let projects: string[];
  try {
    projects = await readdir(options.projectsDir);
  } catch (error) {
    throw new Error(`the Claude Code projects folder ${options.projectsDir} cannot be read (${getErrorMessage(error)}); set AGENT_MANAGER_PROJECTS_DIR or CLAUDE_CONFIG_DIR if it lives elsewhere`);
  }
  const files: Array<{ path: string; mtimeMs: number; size: number }> = [];
  for (const project of projects) {
    const dir = join(options.projectsDir, project);
    let names: string[];
    try {
      names = await readdir(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      if (!name.endsWith('.jsonl')) {
        continue;
      }
      try {
        const info = await stat(join(dir, name));
        files.push({ path: join(dir, name), mtimeMs: info.mtimeMs, size: info.size });
      } catch {
        continue;
      }
    }
  }
  files.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const seen = new Set<string>();
  for (const file of files.slice(0, maxFiles)) {
    let text: string;
    try {
      const handle = await open(file.path, 'r');
      try {
        const length = Math.min(file.size, tailBytes);
        const buffer = Buffer.alloc(length);
        await handle.read(buffer, 0, length, file.size - length);
        text = buffer.toString('utf8');
      } finally {
        await handle.close();
      }
    } catch {
      continue;
    }
    const ids = [...text.matchAll(/"(?:model|requestedModel)":"([^"]+)"/g)].map((match) => match[1]!).reverse();
    for (const id of ids) {
      if (ID_SHAPE.test(id)) {
        seen.add(id);
      }
    }
  }
  return [...seen];
}

export interface ModelProviderReport {
  provider: ProviderDetection;
  /** The older versions that are safe to offer for this provider. */
  choices: LaunchModelChoice[];
  /** Why there are none (empty when there are some). */
  note: string;
}

export interface ModelProviderOptions {
  env: Record<string, string | undefined>;
  /** Default: the home directory. */
  home?: string;
  projectsDir?: string;
  maxFiles?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Reads the signals (read-only) and answers. A signal that cannot be read is evidence in the answer, never a silent skip. */
export async function modelProviderReport(options: ModelProviderOptions): Promise<ModelProviderReport> {
  const home = options.home ?? homedir();
  const configDir = options.env['CLAUDE_CONFIG_DIR'] !== undefined && options.env['CLAUDE_CONFIG_DIR'].trim() !== '' ? options.env['CLAUDE_CONFIG_DIR'] : join(home, '.claude');
  const settingsPath = join(configDir, 'settings.json');
  let settingsEnv: Record<string, unknown> | undefined;
  let settingsProblem: string | undefined;
  let raw: string | undefined;
  try {
    raw = await readFile(settingsPath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      settingsProblem = `${settingsPath} cannot be read (${getErrorMessage(error)}): its env block was not used`;
    }
  }
  if (raw !== undefined) {
    try {
      const parsed: unknown = JSON.parse(raw);
      const block: unknown = isRecord(parsed) ? parsed['env'] : undefined;
      if (block !== undefined && !isRecord(block)) {
        settingsProblem = `${settingsPath} has an env block that is not an object: it was not used`;
      } else if (block !== undefined) {
        settingsEnv = block;
      }
    } catch {
      // The parser message can quote the file: only the fact is reported.
      settingsProblem = `${settingsPath} is not valid JSON: its env block was not used`;
    }
  }
  let observedIds: string[] = [];
  let observedProblem: string | undefined;
  try {
    observedIds = await readObservedModelIds({ projectsDir: options.projectsDir ?? resolveProjectsDir(options.env, home), ...(options.maxFiles === undefined ? {} : { maxFiles: options.maxFiles }) });
  } catch (error) {
    observedProblem = getErrorMessage(error);
  }
  const provider = detectModelProvider({ env: options.env, settingsEnv, settingsProblem, observedIds, observedProblem });
  return { provider, ...olderVersionChoices(provider, observedIds) };
}
