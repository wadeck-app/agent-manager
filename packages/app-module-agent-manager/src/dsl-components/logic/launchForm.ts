import { launchModelChoices } from '@wadeck-app/agent-manager-core/models';
import type { OwnedHostKind, OwnedLaunchRequest } from '../shared.js';
import { getErrorMessage } from './errorText.js';

/** The remembered choices of the New session dialog (host, model, permission mode). The folder and the name are never remembered. */
export const LAUNCH_STORAGE_KEY = 'agent-manager.launch.v1';

export interface HostChoice {
  id: OwnedHostKind;
  /** The label of the choice: the same word as the badge of the rows. */
  label: string;
  /** The code of the experiment (the plan calls them X1, X3 and X2). */
  tag: string;
  /** One honest line about what the user gets and gives up. */
  description: string;
}

export const HOST_CHOICES: readonly HostChoice[] = [
  {
    id: 'stream-json',
    label: 'Web session',
    tag: 'X1',
    description: 'Runs as a child of the agent-manager daemon: structured log, permission requests answered in this page, no terminal to look at.',
  },
  {
    id: 'hc',
    label: 'Terminal session',
    tag: 'X3',
    description: 'Runs in a herdr-core terminal (hc): the real Claude Code screen, permission requests are answered in that terminal, not here.',
  },
  {
    id: 'bg',
    label: 'Background session',
    tag: 'X2',
    description: 'Survives the daemon, you can attach in a terminal, permissions are answered in the terminal, replies arrive as peer messages.',
  },
];

/** The tools of the Terminal host (#189). Claude Code is the default; the other two are started in a herdr-core terminal only. An enum, never a program path. */
export type LaunchToolId = 'claude' | 'opencode' | 'codex';

export interface ToolChoice {
  id: LaunchToolId;
  label: string;
  description: string;
}

export const TOOL_CHOICES: readonly ToolChoice[] = [
  { id: 'claude', label: 'Claude Code', description: 'The default: model aliases, permission modes, remote approval, fork and hand over.' },
  { id: 'opencode', label: 'OpenCode', description: 'Starts opencode in the terminal. No remote approval, fork or hand over; answer its prompts in the terminal.' },
  { id: 'codex', label: 'Codex', description: 'Starts codex in the terminal. No remote approval, fork or hand over; answer its prompts in the terminal.' },
];

/** What the dialog and the row say about every tool other than Claude Code (T-29 e). */
export const TOOL_GUARDRAILS_NOTE = 'Not covered by the Claude guardrails plugin: nothing here stops a command of this tool. Answer its permission prompts in its terminal.';

/**
 * The sandbox modes of Codex the dialog offers: a mirror of the allow-list of the daemon (agent-manager-core toolArgs.ts), which is the authority and refuses
 * anything else. `danger-full-access` and every flag that skips approvals are not offered.
 */
export const CODEX_SANDBOX_OPTIONS: readonly ChoiceOption[] = [
  { value: '', label: 'Default (Codex decides)' },
  { value: 'read-only', label: 'read-only: no writes' },
  { value: 'workspace-write', label: 'workspace-write: writes in the folder' },
];

export interface ChoiceOption {
  /** '' means "do not pass the option": Claude Code uses its own default. */
  value: string;
  label: string;
  /** A short sentence for the tooltip of the field while this option is selected (never inline text). */
  hint?: string;
  /** A choice that lifts a protection (YOLO): never remembered, never taken from the address, and a visible warning while selected. */
  risky?: boolean;
}

/** The hint of the option holding `value`, '' when there is none (an unknown value, or an option without hint). */
export function choiceHint(options: readonly ChoiceOption[], value: string): string {
  return options.find((option) => option.value === value)?.hint ?? '';
}

/**
 * The model choices: Default, the latest aliases and the 5.x versions, built from the model table of agent-manager-core (one source of truth, research/model-versions.md).
 * The daemon only checks the shape, so a model the account does not serve fails at the first message of the session with Claude Code's own error.
 */
export const MODEL_OPTIONS: readonly ChoiceOption[] = [
  { value: '', label: 'Default (Claude Code decides)', hint: 'No --model is passed: Claude Code uses its own default model.' },
  ...launchModelChoices(),
];

/** The text shown while YOLO is selected, and in the confirmation of the header switch: what it does and what it does not cover. */
export const YOLO_WARNING =
  'YOLO (bypassPermissions): every tool runs without asking, including shell commands and file writes. The Claude guardrails plugin still applies, but only to what its rules cover: nothing else stops a tool.';

/** The permission modes of `claude --permission-mode`; the daemon only checks that it is one word, so Claude Code is the judge of the names. */
export const PERMISSION_MODE_OPTIONS: readonly ChoiceOption[] = [
  { value: '', label: 'Default (Claude Code decides)' },
  { value: 'default', label: 'default: ask before each tool' },
  { value: 'acceptEdits', label: 'acceptEdits: file edits without asking' },
  { value: 'plan', label: 'plan: read-only, a plan first' },
  { value: 'auto', label: 'auto: a classifier decides' },
  { value: 'bypassPermissions', label: 'YOLO: bypassPermissions, no asking', hint: YOLO_WARNING, risky: true },
];

/** True for a permission mode that lifts the asking (YOLO). */
export function isRiskyMode(value: string): boolean {
  return PERMISSION_MODE_OPTIONS.some((option) => option.value === value && option.risky === true);
}

export interface LaunchPrefs {
  hostKind: OwnedHostKind;
  /** Absent = Claude Code. Applies to the Terminal host only (see selectedTool). */
  tool?: LaunchToolId;
  model: string;
  permissionMode: string;
}

export const DEFAULT_LAUNCH_PREFS: LaunchPrefs = { hostKind: 'stream-json', model: '', permissionMode: '' };

/** The tool the choices describe: another tool only with the Terminal host (the others run Claude Code), else Claude Code. */
export function selectedTool(prefs: Pick<LaunchPrefs, 'hostKind'> & Partial<LaunchPrefs>): LaunchToolId {
  return prefs.hostKind === 'hc' && prefs.tool !== undefined ? prefs.tool : 'claude';
}

/** A value the options offer AND that may come from storage or the address: a risky option (YOLO) is chosen in the dialog, never restored. */
export function knows(options: readonly ChoiceOption[], value: unknown): value is string {
  return typeof value === 'string' && options.some((option) => option.value === value && option.risky !== true);
}

/** The shape of a model id of any provider (Anthropic, Bedrock `us.anthropic...-v1:0`, Vertex `...@2025...`): one token, never executed or interpolated anywhere. */
const MODEL_ID_SHAPE = /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,127}$/;

/** True for a string that looks like a model id. It proves nothing about the account: only the provider answer (GET /models) can vouch for an id outside the static options. */
export function plausibleModelId(value: unknown): value is string {
  return typeof value === 'string' && MODEL_ID_SHAPE.test(value);
}

/** A model that storage or the address may carry: a static option, or a plausible id kept as PENDING until GET /models answers (modelChoices.ts `settleModel`). */
export function restorableModel(value: unknown): value is string {
  return knows(MODEL_OPTIONS, value) || plausibleModelId(value);
}

export interface ReadLaunchPrefs {
  prefs: LaunchPrefs;
  /** A sentence when the storage cannot be read or holds something not usable (the defaults, or the default of that field, are used); empty otherwise. */
  problem: string;
}

/**
 * What was saved, field by field: a missing field gets the default silently, an unknown or corrupt one gets the default AND is said in `problem` (a stale choice must
 * not break the dialog, nor be replaced without a word). A storage that throws is a problem too, never "nothing saved".
 */
export function readLaunchPrefs(): ReadLaunchPrefs {
  const fix = 'Pick the choices again in this dialog to save valid ones over it.';
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(LAUNCH_STORAGE_KEY);
  } catch (error) {
    return { prefs: DEFAULT_LAUNCH_PREFS, problem: `Your remembered launch choices cannot be read (${getErrorMessage(error)}), the defaults are used. Allow site data for this page in the browser.` };
  }
  if (raw === null) {
    return { prefs: DEFAULT_LAUNCH_PREFS, problem: '' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    return { prefs: DEFAULT_LAUNCH_PREFS, problem: `The remembered launch choices (key ${LAUNCH_STORAGE_KEY} of this browser) are not JSON (${getErrorMessage(error)}), the defaults are used. ${fix}` };
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { prefs: DEFAULT_LAUNCH_PREFS, problem: `The remembered launch choices (key ${LAUNCH_STORAGE_KEY} of this browser) are not an object, the defaults are used. ${fix}` };
  }
  const saved: Record<string, unknown> = Object.fromEntries(Object.entries(parsed));
  const host = HOST_CHOICES.find((choice) => choice.id === saved['hostKind']);
  const invalid: string[] = [];
  const check = (field: string, valid: boolean): void => {
    if (saved[field] !== undefined && !valid) {
      invalid.push(`${field} ${JSON.stringify(saved[field])}`);
    }
  };
  const tool = TOOL_CHOICES.find((choice) => choice.id === saved['tool']);
  check('hostKind', host !== undefined);
  check('tool', tool !== undefined);
  check('model', restorableModel(saved['model']));
  check('permissionMode', knows(PERMISSION_MODE_OPTIONS, saved['permissionMode']));
  return {
    prefs: {
      hostKind: host === undefined ? DEFAULT_LAUNCH_PREFS.hostKind : host.id,
      ...(tool === undefined || tool.id === 'claude' ? {} : { tool: tool.id }),
      model: restorableModel(saved['model']) ? saved['model'] : DEFAULT_LAUNCH_PREFS.model,
      permissionMode: knows(PERMISSION_MODE_OPTIONS, saved['permissionMode']) ? saved['permissionMode'] : DEFAULT_LAUNCH_PREFS.permissionMode,
    },
    problem: invalid.length === 0 ? '' : `The remembered launch choices (key ${LAUNCH_STORAGE_KEY} of this browser) hold values that are not offered any more: ${invalid.join(', ')}. The default is used for them. ${fix}`,
  };
}

/**
 * Returns an error text when the choices could not be kept (a browser that refuses storage), so the dialog can say it instead of forgetting silently.
 * A risky permission mode (YOLO) is not kept: the next dialog starts on the default, so a click of today is not a silent choice of tomorrow.
 */
export function saveLaunchPrefs(prefs: LaunchPrefs): string {
  try {
    // The model and the mode of another tool are not Claude's: they are not kept (a model of OpenCode would be refused as a Claude model when read back).
    const kept = prefs.tool !== undefined && prefs.tool !== 'claude' ? { ...prefs, model: '', permissionMode: '' } : isRiskyMode(prefs.permissionMode) ? { ...prefs, permissionMode: '' } : prefs;
    window.localStorage.setItem(LAUNCH_STORAGE_KEY, JSON.stringify(kept));
    return '';
  } catch (error) {
    return `Your choices could not be remembered for next time (${getErrorMessage(error)}). Allow site data for this page in the browser, or free its storage, then pick them again.`;
  }
}

export const MAX_CWD_CHARS = 1024;
export const MAX_NAME_CHARS = 64;
const HC_NAME = /^[a-z0-9][a-z0-9_-]{0,31}$/;

/** A Windows drive path (C:\x or C:/x), a UNC path (\\server\share) or a POSIX path (/x). The daemon makes the real check (the folder must exist). */
const ABSOLUTE = /^(?:[A-Za-z]:[\\/]|\\\\[^\\/]+[\\/][^\\/]+|\/)/;

/** '' when the folder text is acceptable, else what to fix. Empty is not an error text here: the Launch button is disabled while it is empty. */
export function cwdProblem(text: string): string {
  const cwd = text.trim();
  if (cwd === '') {
    return '';
  }
  if (cwd.length > MAX_CWD_CHARS) {
    return `The path has ${cwd.length} characters, the limit is ${MAX_CWD_CHARS}.`;
  }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(cwd)) {
    return 'The path must be a single line without control characters.';
  }
  if (!ABSOLUTE.test(cwd)) {
    return 'Give the absolute path of the folder (C:\\Projects\\shop or /home/me/shop): a relative path would be read against the daemon, not against you.';
  }
  return '';
}

/** '' when the name is acceptable (an empty one is fine). A terminal name is also the name of the hc terminal, which has a stricter shape. */
export function nameProblem(text: string, hostKind: OwnedHostKind): string {
  const name = text.trim();
  if (name === '') {
    return '';
  }
  if (name.length > MAX_NAME_CHARS) {
    return `The name has ${name.length} characters, the limit is ${MAX_NAME_CHARS}.`;
  }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(name)) {
    return 'The name must be a single line without control characters.';
  }
  if (hostKind === 'bg' && name.startsWith('-')) {
    return 'A background session name must not start with "-" (it would be read as an option of claude).';
  }
  if (hostKind === 'hc' && !HC_NAME.test(name)) {
    return 'A terminal session name is also the name of its terminal: 1 to 32 characters of a-z, 0-9, "-" and "_", starting with a letter or a digit.';
  }
  return '';
}

export interface LaunchForm {
  hostKind: OwnedHostKind;
  tool?: LaunchToolId;
  cwd: string;
  model: string;
  permissionMode: string;
  name: string;
}

/** The body of POST /owned/launch: only the fields that have a value (the daemon refuses an empty string). */
export function launchBody(form: LaunchForm): OwnedLaunchRequest {
  const model = form.model.trim();
  const permissionMode = form.permissionMode.trim();
  const name = form.name.trim();
  const tool = selectedTool({ hostKind: form.hostKind, ...(form.tool === undefined ? {} : { tool: form.tool }) });
  return { hostKind: form.hostKind, ...(tool === 'claude' ? {} : { tool }), cwd: form.cwd.trim(), ...(model === '' ? {} : { model }), ...(permissionMode === '' ? {} : { permissionMode }), ...(name === '' ? {} : { name }) };
}
