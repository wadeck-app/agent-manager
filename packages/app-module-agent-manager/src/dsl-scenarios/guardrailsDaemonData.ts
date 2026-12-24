import type { ScenarioHandler } from '@wadeck-app/app-core-sdk/scenarios';
import type { DenialDto, DenialsDto, GuardrailsOverviewDto } from '../commons/guardrails.js';

const BASE = '/api/modules/agent-manager';
const MINUTE = 60_000;

// The paths are the ones of a Windows machine, as the real route writes them (absolute, rule 5 of the UX quality pass).
// violations-suppress: shared/no-out-of-repo-path mock text of a Windows machine shown in a scenario, never read from disk
const PLUGIN_FILE = 'C:\\Users\\me\\.claude\\plugins\\cache\\local-marketplace\\w-guardrails\\1.29.0\\scripts\\categories.js';
// violations-suppress: shared/no-out-of-repo-path mock text of a Windows machine shown in a scenario, never read from disk
const RULES_FILE = 'C:\\Projects\\shop\\.claude\\guardrails.json';

function overviewOf(daemonDown: boolean): GuardrailsOverviewDto {
  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    killSwitch: { active: false, path: '', errorText: '' },
// violations-suppress: shared/no-out-of-repo-path mock text of a Windows machine shown in a scenario, never read from disk
    projects: [{ path: 'C:\\Projects\\shop', sources: ['registry'], hasFiles: true }],
    sourcesText: [
      'Claude Code session registry (C:\\Users\\me\\.claude\\sessions): 1 folder(s) from 1 session(s), alive or ended.',
      daemonDown ? 'Sessions launched by the agent-manager daemon: NOT asked (the daemon is not running). Their folders are scanned only when they also have a registry file.' : 'Sessions launched by the agent-manager daemon: 0 session(s).',
    ],
    daemonDown,
    grants: [],
    sessions: [],
// violations-suppress: shared/no-out-of-repo-path mock text of a Windows machine shown in a scenario, never read from disk
    configs: [{ project: 'C:\\Projects\\shop', file: RULES_FILE, state: 'ok', categories: [{ name: 'rm', decision: 'deny' }], categoryMessages: 0, protectedFiles: [], hasSecrets: false, warnings: [], errorText: '' }],
    problems: [],
    hiddenEntries: 0,
    rulesNote: `Rules view needs plugin API A2: the default decision of each category lives in the plugin code (${PLUGIN_FILE}), which this module does not execute. Shown: only what the rules file of each project says (for example ${RULES_FILE}). A category absent from it keeps the plugin default.`,
    formatVersion: 1,
  };
}

function denialsOf(count: number): DenialsDto {
  const now = Date.now();
  const denials: DenialDto[] = Array.from({ length: count }, (_, index) => ({
    at: now - index * 3 * MINUTE,
    day: new Date(now - index * 3 * MINUTE).toISOString().slice(0, 10),
    session: '287760ca:M',
    prefix: '287760ca',
    sessionName: 'shop agent',
    decision: 'deny',
    category: index % 2 === 0 ? 'rm' : 'interpreter-exec',
// violations-suppress: shared/no-out-of-repo-path mock text of a Windows machine shown in a scenario, never read from disk
    project: 'C:\\Projects\\shop',
    tool: 'Bash',
    file: '',
    hasCommand: true,
  }));
  return {
    ok: true,
    generatedAt: new Date(now).toISOString(),
    denials,
    days: [new Date(now).toISOString().slice(0, 10)],
    categories: ['interpreter-exec', 'rm'],
    filter: { day: '', category: '', session: '', limit: 100 },
    truncated: false,
    bytesRead: 4096,
    skipped: { count: 0, example: '' },
    withCommands: false,
    note: '',
    problems: [],
  };
}

/**
 * The routes of the Guardrails page with the daemon down and 40 denials whose commands are hidden. POST /daemon/start answers after 1.5 s; when `startOk` the next
 * overview says the daemon runs (as the page sees it at its next 5 s poll), otherwise the mock daemon stays down and the start fails.
 */
export function guardrailsDaemonRoutes(startOk: boolean): Record<string, ScenarioHandler> {
  let daemonDown = true;
  return {
    [`GET ${BASE}/guardrails/overview`]: () => ({ body: overviewOf(daemonDown) }),
    [`GET ${BASE}/guardrails/denials`]: () => ({ body: denialsOf(40) }),
    [`POST ${BASE}/daemon/start`]: () => {
      if (startOk) {
        daemonDown = false;
        return { delayMs: 1500, body: { ok: true, started: true, alreadyRunning: false, pid: 4242 } };
      }
      return { delayMs: 1500, status: 409, body: { ok: false, error: { code: 'cli-bundle-unknown', message: 'cli-bundle.json does not exist: the module does not know where the agent-manager CLI is', hint: 'run: agent-manager cli register, then try again.' }, message: 'cli-bundle.json does not exist: the module does not know where the agent-manager CLI is. run: agent-manager cli register, then try again.' } };
    },
  };
}
