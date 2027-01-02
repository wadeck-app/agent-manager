import { defineScenarios } from '@wadeck-app/app-core-sdk/scenarios';
import type { ScenarioHandler } from '@wadeck-app/app-core-sdk/scenarios';
import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import type {
  AdoptCheckDto,
  ApiError,
  ApiFailure,
  BackgroundTasksOk,
  BatchRecipientResult,
  CustomGroupDto,
  BatchReplyOk,
  HcPermissionDecisionOk,
  HcPermissionOk,
  LogEntry,
  LogOk,
  LogToolCallEntry,
  OwnedAdoptOk,
  OwnedDecisionOk,
  OwnedPermissionDto,
  OwnedPermissionsOk,
  OwnedExitDto,
  OwnedListOk,
  EntryOk,
  FolderCheckOk,
  FolderListOk,
  FolderRecentOk,
  FolderRootsOk,
  FolderSearchOk,
  LocateOk,
  OwnedSessionDto,
  OwnedSwitchOk,
  ReplyStatusOk,
  SessionRowDto,
  SessionsOk,
  SubagentDto,
  TransportStatusDto,
} from '../commons/api.js';
import { markMessage } from '../commons/errorMarks.js';
import { ownedDto as baseOwnedDto, row as baseRow } from '../commons/situations/sessions.js';
import { forkNameOf } from '../commons/forkName.js';
import { emptyEntries, MANY_COUNT, manyEntries, kindsEntries, MY_MESSAGES_IDS, olderPage, olderTail } from './data/myMessagesData.js';
import { COMPACTION_ID, compactionEntries } from './data/compactionData.js';
import { OLDER_DAEMON_DOWN, olderHandlers, type OlderVariant } from './data/olderData.js';
import { remoteHandlers, type RemoteVariant } from './data/remoteData.js';
import { IMAGES_ID, imagesEntries, imagesHandler } from './data/imagesData.js';
import { guardrailsDaemonRoutes } from './data/guardrailsDaemonData.js';
import { checkGroupName, GROUP_COLORS, GROUP_SORTS, isGroupColor, isGroupSort, MAX_GROUPS, placeMember } from '../commons/groups.js';
import { MAX_BATCH_GRANT_PAIRS, MAX_CATEGORIES_PER_GRANT, type BatchGrantResult, type BatchGrantsOk, type BatchRevokeOk, type BatchRevokeResult, type CliGrantDto, type GrantsAddedDto, type GrantDto, type GrantModeDto, type GrantRevokedDto, type GuardrailBlocksDto, type GuardrailsOverviewDto, type RuleCategoryDto, type SessionGrantsDto, type SessionRulesDto } from '../commons/guardrails.js';

/*
 * Mock backends of the Agents page for states that fixtures cannot reach: the folded texts behind "Show full", "Show N more", "Show all (N lines, M characters)" and
 * "Show all N" / "Show more", and the adoption of an external session (#71: hc terminal, another terminal with the kill offered, another terminal whose identity proof failed, an ended session that cannot be adopted). Every scenario lists one session to select (the others only fill the list). Nothing here is real: a write answers a plain ok.
 */

const BASE = '/api/modules/agent-manager';
const MINUTE = 60_000;

/** The session and the message (transcript uuid) of the scenarios "thread-link": the address `?session=THREAD_LINK_ID&thread=THREAD_LINK_MESSAGE` opens the dialog. */
const THREAD_LINK_ID = '00000000-0000-4000-8000-000000000072';
const THREAD_LINK_MESSAGE = 'u-thread-link-1';

const LONG_QUOTE =
  'Please review the whole migration plan for the billing service before we start: the order of the steps, the rollback path of each step, the data we copy ' +
  'from the old tables, who owns the cut-over window, and what we tell the support team. I want a short list of risks first, then the detailed answer.';

const BASH_BODY = [
  'cd /work/shop && git stash push --include-untracked --message "before the cleanup"',
  'rm -rf build dist .cache coverage',
  'npm ci --no-audit --no-fund',
  'npm run build -- --mode production',
  'npm test -- --bail --reporter dot',
  'git stash pop',
  'echo "cleanup finished"',
].join('\n');

const REASONS = [
  'A turn is running: the assistant is answering "Review the migration plan"',
  'Waiting on a permission request for Bash: rm -rf build dist',
  'Sub-agent "Explore" is still running (started 2 minutes ago)',
  'Sub-agent "general-purpose" is still running (started 5 minutes ago)',
  'Tool Bash is running: npm test',
  'Background task "dev server" is still running',
  '2 queued messages are not answered yet',
];

function noReadiness(): SessionRowDto['adoptReadiness'] {
  return { state: 'free', reasons: [] };
}

interface RowInput {
  id: string;
  name: string;
  state: SessionRowDto['state'];
  status: string;
  minutesAgo: number;
  owned?: boolean;
  /** False for a session whose process is gone (default true). */
  alive?: boolean;
  host?: SessionRowDto['host'];
  ownedState?: SessionRowDto['ownedState'];
  readiness?: SessionRowDto['adoptReadiness'];
  reason?: string;
  liveness?: { check: NonNullable<SessionRowDto['livenessCheck']>; detail?: string };
  guardrailBlocks?: GuardrailBlocksDto;
}

/** A scenario row: the shared session builder (commons/situations) with this scenario's identity, timing and ownership. */
function row(input: RowInput): SessionRowDto {
  const owned = input.owned === true;
  return baseRow({
    sessionId: input.id,
    displayName: input.name,
    cwd: '/work/shop',
    pid: 4000 + input.id.length,
    harness: 'Claude Code 2.1.330',
    version: '2.1.330',
    status: input.status,
    alive: input.alive !== false,
    ...(input.liveness === undefined ? {} : { livenessCheck: input.liveness.check, ...(input.liveness.detail === undefined ? {} : { livenessDetail: input.liveness.detail }) }),
    statusUpdatedAt: Date.now() - input.minutesAgo * MINUTE,
    state: input.state,
    reason: input.reason ?? '',
    lastActivity: 'Review the migration plan',
    launchedBy: owned ? 'agent-manager' : 'discovered',
    ...(owned ? { ownedId: input.id } : {}),
    host: owned ? (input.host ?? 'stream-json') : null,
    ...(owned ? { ownedState: input.ownedState ?? 'idle' } : {}),
    adoptReadiness: input.readiness ?? noReadiness(),
    model: { id: 'claude-sonnet-5-5', displayName: 'Sonnet 5.5', known: true },
    ...(input.guardrailBlocks === undefined ? {} : { guardrailBlocks: input.guardrailBlocks }),
  });
}

function sessionsBody(rows: SessionRowDto[], daemonStaleText = '', ownedError: ApiError | null = null): SessionsOk {
  return {
    ok: true,
    show: 'alive',
    dir: '/home/user/.claude/sessions',
    generatedAt: new Date().toISOString(),
    sessions: rows,
    customGroups: [],
    userStateError: '',
    unreadable: [],
    unreadableText: '',
    guardrailsErrorText: '',
    hiddenDead: 0,
    hiddenText: '',
    emptyText: '',
    ownedError,
    ownedErrorText: ownedError === null ? '' : `${ownedError.message}. ${ownedError.hint}`,
    ownedDown: null,
    ownedDownText: '',
    ownedStateErrorText: '',
    daemonStaleText,
    // Mock counts: the alive rows split into busy and idle (the 'other' group is not reached by the scenarios).
    summary: { busy: rows.filter((r) => r.alive && r.status === 'busy').length, idle: rows.filter((r) => r.alive && r.status !== 'busy').length, other: 0, alive: rows.filter((r) => r.alive).length, dead: rows.filter((r) => !r.alive).length },
  };
}

function userPrompt(index: number, uuid: string, text: string): LogEntry {
  return {
    kind: 'user-prompt',
    key: `p${index}`,
    offset: index * 100,
    timestamp: Date.now() - (20 - index) * MINUTE,
    uuid,
    source: 'human',
    queued: false,
    isMeta: false,
    text,
    textTruncated: false,
    textBytes: text.length,
    images: [],
  };
}

function assistantText(index: number, uuid: string, text: string): LogEntry {
  return {
    kind: 'assistant-text',
    key: `a${index}`,
    offset: index * 100,
    timestamp: Date.now() - (20 - index) * MINUTE,
    uuid,
    messageId: `msg_${index}`,
    model: 'claude-sonnet-5-5',
    text,
    textTruncated: false,
    textBytes: text.length,
  };
}

function logBody(sessionId: string, entries: LogEntry[], subagents: SubagentDto[] = []): LogOk {
  return {
    ok: true,
    sessionId,
    entries,
    cursor: 'c-end',
    olderCursor: null,
    more: false,
    subagents,
    subagentsNote: '',
    activity: { scope: 'window', runningToolCalls: [], tokensTotal: 1200, contextEstimate: 8000, turnsCount: entries.length, errorsCount: 0 },
    status: { model: { id: 'claude-sonnet-5-5', displayName: 'Sonnet 5.5', known: true } },
    truncated: { fieldsCut: 0, bodyCapped: false, unreadableLines: 0 },
    limits: { textChars: 20_000, inputChars: 8192, resultPreviewChars: 500, maxEntries: 500, maxBodyBytes: 1_000_000 },
    note: '',
  };
}

function transport(overrides: Partial<TransportStatusDto>): TransportStatusDto {
  return {
    transportId: 'socket',
    description: 'Claude Code socket (direct)',
    kind: 'direct',
    probed: true,
    available: true,
    reason: 'The session socket answers',
    fix: '',
    warnings: [],
    selected: true,
    isDefault: true,
    sessionOverride: false,
    deliveredAs: 'peer',
    deliveredAsText: 'peer message (wrapped by Claude Code)',
    marker: 'none',
    ...overrides,
  };
}

function replyStatus(sessionId: string, transports: TransportStatusDto[]): ReplyStatusOk {
  return {
    ok: true,
    sessionId,
    sessionAlive: true,
    selectedFrom: 'default',
    selectedTransportId: 'socket',
    defaultTransportId: 'socket',
    sessionOverrideTransportId: null,
    transports,
    replyMarker: { mode: 'none', source: 'default', text: 'Replies are sent as typed.' },
    messages: [],
    warnings: [],
    limits: { maxTextChars: 20_000, maxImages: 4, maxImageBytes: 500_000, maxBodyBytes: 1_000_000 },
  };
}

/** A scenario's owned session: the shared owned-session builder with this scenario's id, model and running state. */
function ownedDto(id: string): OwnedSessionDto {
  return baseOwnedDto({
    id,
    cwd: '/work/shop',
    model: 'claude-sonnet-5-5',
    permissionMode: 'default',
    name: 'Billing migration',
    claudeVersion: '2.1.330',
    startedAt: Date.now() - 30 * MINUTE,
    state: 'running',
  });
}

function ownedList(dtos: OwnedSessionDto[]): OwnedListOk {
  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    daemon: {
      pid: 5000,
      startedAt: Date.now() - 60 * MINUTE,
      uptimeMs: 60 * MINUTE,
      owned: { total: dtos.length, live: dtos.length, idle: 0, running: dtos.length, requiresAction: 0, exited: 0, interrupted: 0, unobserved: 0 },
      leftovers: 0,
      stopping: false,
    },
    sessions: dtos,
  };
}

/** Numbered sentences, so that a cut text and the whole text are told apart at a glance. */
function filler(chars: number): string {
  const sentences: string[] = [];
  for (let i = 1; sentences.join(' ').length < chars; i += 1) {
    sentences.push(`Step ${i}: check the billing migration and keep the rollback path of this step in view.`);
  }
  return sentences.join(' ').slice(0, chars);
}

/** What the log route keeps of what it cuts (the first characters; the flag; the full size). */
const LOG_TEXT_CHARS = 4000;
const LOG_PREVIEW_CHARS = 500;
const INPUT_PREVIEW_CHARS = 200;

interface ShortenedSet {
  /** What the log answer holds (cut). */
  cut: LogEntry[];
  /** What the entry route answers, by key (whole). */
  whole: Record<string, LogEntry>;
}

/** A prompt of 6000 characters, an answer of 5000 and a tool call with an input of about 5000 characters and an output of 3000, all cut as the log route does. */
function shortenedSet(): ShortenedSet {
  const prompt = filler(6000);
  const answer = filler(5000);
  const input = { file_path: 'src/billing/migration.ts', content: filler(4900) };
  const output = filler(3000);
  const promptEntry = userPrompt(1, 'u-sh-1', prompt);
  const answerEntry = assistantText(2, 'u-sh-2', answer);
  const call: LogToolCallEntry = {
    key: 'call:toolu_write_1',
    offset: 300,
    timestamp: Date.now() - 17 * MINUTE,
    kind: 'tool-call',
    id: 'toolu_write_1',
    name: 'Write',
    inputSummary: 'src/billing/migration.ts',
    input,
    inputTruncated: false,
    status: 'ok',
    startedAt: Date.now() - 17 * MINUTE,
    finishedAt: Date.now() - 17 * MINUTE + 800,
    durationMs: 800,
    resultPreview: output,
    resultPreviewTruncated: false,
    resultBytes: output.length,
    resultOffset: 400,
  };
  const cutCall: LogToolCallEntry = {
    ...call,
    input: {},
    inputTruncated: true,
    inputPreview: JSON.stringify(input).slice(0, INPUT_PREVIEW_CHARS),
    resultPreview: output.slice(0, LOG_PREVIEW_CHARS),
    resultPreviewTruncated: true,
  };
  const cutPrompt = { ...promptEntry, text: prompt.slice(0, LOG_TEXT_CHARS), textTruncated: true } as LogEntry;
  const cutAnswer = { ...answerEntry, text: answer.slice(0, LOG_TEXT_CHARS), textTruncated: true } as LogEntry;
  return { cut: [cutPrompt, cutAnswer, cutCall], whole: { [promptEntry.key]: promptEntry, [answerEntry.key]: answerEntry, [call.key]: call } };
}

interface ScenarioData {
  rows: SessionRowDto[];
  entries: Record<string, LogEntry[]>;
  /** Whole entries by session id and key: what GET /sessions/:id/log/entry answers. */
  wholeEntries?: Record<string, Record<string, LogEntry>>;
  /** Answer the first request of every key with an error (the next one succeeds), to see the error path of "Shortened: show the full text". */
  failFirstEntryRequest?: boolean;
  owned?: OwnedSessionDto[];
  /** The sub-agents the log of a session lists (absent: none). */
  subagents?: Record<string, SubagentDto[]>;
  /** The "daemon runs X, installed Y" sentence of GET /sessions (D62); absent: the daemon is the installed build. */
  daemonStaleText?: string;
  /** The daemon cannot be asked (GET /sessions `ownedError`): the page treats the daemon as down. Absent: it answers. */
  ownedError?: ApiError;
  replyStatuses?: Record<string, ReplyStatusOk>;
  /** The answer of GET /sessions/:id/background-tasks by session id (absent: no task, the whole transcript read). */
  background?: Record<string, Omit<BackgroundTasksOk, 'sessionId'> | ApiFailure>;
  hcPermissions?: Record<string, HcPermissionOk | { ok: false; error: { code: string; message: string; hint: string } }>;
}

// The routes the Agents page calls on load and on a selection, answered from `data`; every write answers a plain ok (the page is a mock).
/** A guardrails overview with no grant, no session and no problem. */
function emptyOverview(): GuardrailsOverviewDto {
  return { ok: true, generatedAt: new Date().toISOString(), killSwitch: { active: false, path: '', errorText: '' }, projects: [], sourcesText: [], daemonDown: false, grants: [], sessions: [], configs: [], problems: [], hiddenEntries: 0, rulesNote: '', formatVersion: 1 };
}

function routesOf(data: ScenarioData): Record<string, ScenarioHandler> {
  const none = (): { body: { ok: true } } => ({ body: { ok: true } });
  const failedOnce = new Set<string>();
  const table: Record<string, ScenarioHandler> = {
    [`GET ${BASE}/csrf`]: () => ({ body: { ok: true, header: 'X-Agent-Manager-Csrf', token: 'mock-token' } }),
    // The other machines (a page source too): no remote-peers.json, so the panel says none is configured instead of a red "could not be read" over every other scenario. The remote-* scenarios replace it.
    [`GET ${BASE}/remote/peers`]: remoteHandlers('unconfigured')[`GET ${BASE}/remote/peers`]!,
    // The page sources of the Agents page (sessions-page.yaml): a scenario without a route for one of them leaves the page blank. The guardrails answer "nothing granted".
    [`GET ${BASE}/guardrails/overview`]: () => ({ body: emptyOverview() }),
    [`GET ${BASE}/guardrails/sessions/:id/grants`]: ({ params }: ScenarioRequest) => ({ body: { ok: true, code: '', sessionId: params['id'] ?? '', cwd: '/work/shop', cwdNote: '', grants: [], errorText: '' } satisfies SessionGrantsDto }),
    [`GET ${BASE}/guardrails/sessions/:id/rules`]: ({ params }: ScenarioRequest) => ({ body: { ok: true, code: '', sessionId: params['id'] ?? '', cwd: '/work/shop', cwdNote: '', configPath: '', configPresent: false, configError: '', categories: [], errorText: '' } satisfies SessionRulesDto }),
    [`GET ${BASE}/sessions`]: () => ({ body: sessionsBody(data.rows, data.daemonStaleText, data.ownedError) }),
    [`GET ${BASE}/sessions/:id/log`]: ({ params, query }: ScenarioRequest) => {
      const id = params['id'] ?? '';
      const entries = query.get('after') === null ? (data.entries[id] ?? []) : [];
      return { body: logBody(id, entries, query.get('after') === null ? (data.subagents?.[id] ?? []) : []) };
    },
    [`GET ${BASE}/sessions/:id/log/entry`]: ({ params, query }: ScenarioRequest) => {
      const id = params['id'] ?? '';
      const key = query.get('key') ?? '';
      const whole = data.wholeEntries?.[id]?.[key];
      if (whole === undefined) {
        return { status: 404, body: { ok: false, error: { code: 'entry-not-found', message: `The mock transcript has no entry '${key}'`, hint: 'Reload the log and try again.' } } };
      }
      if (data.failFirstEntryRequest === true && !failedOnce.has(key)) {
        failedOnce.add(key);
        return {
          status: 404,
          body: { ok: false, error: { code: 'entry-not-found', message: `The line at offset ${query.get('offset') ?? '?'} holds no entry '${key}'`, hint: 'The transcript may have been rewritten since the log was loaded: reload the log and try again.' } },
        };
      }
      const body: EntryOk = { ok: true, sessionId: id, entry: whole, limits: { textChars: 20_000, inputChars: 8192, resultChars: 100_000 } };
      // A short delay so the loading state of the button can be seen.
      return { delayMs: 700, body };
    },
    // Where the call that started a sub-agent is (`$actions.locateCall`): never found, so the banner says why.
    [`GET ${BASE}/sessions/:id/log/locate`]: ({ params, query }: ScenarioRequest) => ({ body: { ok: true, sessionId: params['id'] ?? '', toolUseId: query.get('toolUseId') ?? '', found: false, transcriptBytes: 0 } satisfies LocateOk }),
    // The reads of the folder pickers and of the typed-path check (`$actions` of the page): a machine with nothing to browse and nothing recent; every typed path is a folder.
    [`GET ${BASE}/folders/roots`]: () => ({ body: { ok: true, roots: [], configFile: 'config.yml', configProblem: '', note: 'Scenario: there is no folder to browse, type the absolute path of the folder.' } satisfies FolderRootsOk }),
    [`GET ${BASE}/folders/recent`]: () => ({ body: { ok: true, folders: [], warnings: [] } satisfies FolderRecentOk }),
    [`GET ${BASE}/folders/search`]: ({ query }: ScenarioRequest) => ({ body: { ok: true, query: query.get('q') ?? '', results: [], truncated: false, scanned: 0, warnings: [] } satisfies FolderSearchOk }),
    [`GET ${BASE}/folders/list`]: ({ query }: ScenarioRequest) => ({ body: { ok: true, path: query.get('path') ?? '', name: '', parent: null, breadcrumbs: [], entries: [], truncated: false, limit: 200, skipped: 0, hasGit: false, warnings: [] } satisfies FolderListOk }),
    [`GET ${BASE}/folders/check`]: ({ query }: ScenarioRequest) => ({ body: { ok: true, path: query.get('path') ?? '', exists: true, isDirectory: true } satisfies FolderCheckOk }),
    [`GET ${BASE}/sessions/:id/reply/status`]: ({ params }: ScenarioRequest) => {
      const id = params['id'] ?? '';
      return { body: data.replyStatuses?.[id] ?? replyStatus(id, [transport({})]) };
    },
    [`GET ${BASE}/sessions/:id/hc-permission`]: ({ params }: ScenarioRequest) => {
      const id = params['id'] ?? '';
      return { body: data.hcPermissions?.[id] ?? { ok: false, error: { code: 'no-terminal', message: 'This session was not started in a herdr-core terminal', hint: 'Start it with hc.' } } };
    },
    [`GET ${BASE}/sessions/:id/background-tasks`]: ({ params }: ScenarioRequest) => {
      const id = params['id'] ?? '';
      const found = data.background?.[id];
      // As the route answers: the session id of an ok answer, and `errorText` on a failure (the page source asks with `inlineErrors=true`).
      if (found === undefined) {
        return { body: { ok: true, sessionId: id, tasks: [], reachedStart: true, note: '' } };
      }
      if (found.ok) {
        return { body: { ...found, sessionId: id } };
      }
      const { message, hint } = found.error;
      return { body: { ...found, errorText: `${message}. ${hint}` } };
    },
    [`GET ${BASE}/owned`]: () => ({ body: ownedList(data.owned ?? []) }),
    // The page source `models`: no provider known, so no older version is offered (the Model field says why in its tooltip).
    [`GET ${BASE}/models`]: () => ({ body: { ok: true, provider: { kind: 'unknown', evidence: [] }, choices: [], note: 'Scenario: the provider is not known, so no older version is offered.' } }),
    [`GET ${BASE}/owned/:id/permissions`]: () => ({ body: { ok: true, permissions: [] } }),
    [`POST ${BASE}/sessions/:id/seen`]: none,
    [`POST ${BASE}/sessions/:id/pin`]: none,
  };
  return table;
}

const PAGES = ['/agents'];

const ADOPT_FIELDS = ['force'];
const ADOPT_KILL_FIELDS = ['confirm', 'force'];

interface AdoptScenarioInput {
  id: string;
  name: string;
  check: AdoptCheckDto;
  from: OwnedAdoptOk['from'];
}

/**
 * An EXTERNAL session (discovered, not owned) with the adopt-check answer given. The two POST routes answer a plausible ok ONLY here (a mock, nothing real): the row
 * of the session is replaced by a Web session with the same id, as the daemon does, so the page selects it.
 */
function adoptScenario(input: AdoptScenarioInput): { routes: Record<string, ScenarioHandler> } {
  const rows = [row({ id: input.id, name: input.name, state: 'idle', status: 'idle', minutesAgo: 2 })];
  const owned: OwnedSessionDto[] = [];
  const adopted = (): { body: OwnedAdoptOk } => {
    const dto = { ...ownedDto(input.id), name: input.name };
    owned.push(dto);
    rows.splice(0, rows.length, row({ id: input.id, name: input.name, state: 'idle', status: 'idle', minutesAgo: 0, owned: true, host: 'stream-json', ownedState: 'idle' }));
    return { body: { ok: true, session: dto, from: input.from, forced: false, readiness: { state: 'free', reasons: [] }, notes: ['Mock: nothing was stopped or resumed.'] } };
  };
  const base = routesOf({
    rows,
    entries: { [input.id]: [userPrompt(1, `u-${input.id}-1`, 'Review the migration plan'), assistantText(2, `u-${input.id}-2`, 'I will list the risks first.')] },
    owned,
  });
  return {
    routes: {
      ...base,
      [`GET ${BASE}/owned/:id/adopt-check`]: () => ({ body: { ok: true, check: input.check } }),
      [`POST ${BASE}/owned/:id/adopt`]: ({ body }: ScenarioRequest) => {
        const extra = unknownFields(body, ADOPT_FIELDS);
        if (extra.length > 0) {
          return { delayMs: 500, ...unknownBody(extra, ADOPT_FIELDS) };
        }
        const { blocked } = input.check;
        if (blocked !== undefined) {
          return { delayMs: 500, ...refusal(409, blocked.code, blocked.reason.replace(/\.$/, ''), blocked.fix) };
        }
        // The daemon ends a process only in a herdr-core terminal: another terminal is the user's to exit (the dialog waits and offers the kill action).
        if (input.check.state === 'other-terminal') {
          return { delayMs: 500, ...refusal(409, 'adopt-process-alive', `The session runs in another terminal (pid ${input.check.pid ?? 'unknown'}): agent-manager never ends it by itself`, 'Exit that process, then adopt again.') };
        }
        return { delayMs: 500, ...adopted() };
      },
      [`POST ${BASE}/owned/:id/adopt-kill`]: ({ body }: ScenarioRequest) => {
        const extra = unknownFields(body, ADOPT_KILL_FIELDS);
        if (extra.length > 0) {
          return { delayMs: 500, ...unknownBody(extra, ADOPT_KILL_FIELDS) };
        }
        const { confirm } = (body ?? {}) as { confirm?: unknown };
        if (typeof confirm !== 'string' || confirm.trim() === '') {
          return { delayMs: 500, ...refusal(400, 'invalid-field', 'confirm is required', 'send {"confirm":"<the short session id or the pid>"}') };
        }
        const { blocked, kill } = input.check;
        if (blocked !== undefined) {
          return { delayMs: 500, ...refusal(409, blocked.code, blocked.reason.replace(/\.$/, ''), blocked.fix) };
        }
        if (kill === undefined || !kill.available) {
          return { delayMs: 500, ...refusal(409, 'adopt-kill-refused', kill?.reason ?? 'There is no process of another terminal to end for this session', 'Exit the process by hand, or adopt without ending it.') };
        }
        if (!kill.confirmWith.includes(confirm.trim())) {
          return { delayMs: 500, ...refusal(409, 'adopt-confirm-mismatch', `'${confirm.trim().slice(0, 40)}' is neither the short session id nor the pid`, `Type ${kill.confirmWith.join(' or ')} to confirm.`) };
        }
        return { delayMs: 500, ...adopted() };
      },
    },
  };
}

const ADOPT_HC_ID = '00000000-0000-4000-8000-000000000008';
const ADOPT_OTHER_ID = '00000000-0000-4000-8000-000000000009';
const ADOPT_REFUSED_PROOF_ID = '00000000-0000-4000-8000-000000000010';
const ADOPT_ENDED_ID = '00000000-0000-4000-8000-000000000011';
const LIVENESS_UNKNOWN_ID = '00000000-0000-4000-8000-000000000012';
const ADOPT_BG_ID = '00000000-0000-4000-8000-000000000013';
const ADOPT_BG_UNLISTED_ID = '00000000-0000-4000-8000-000000000014';

const SEND_STATUS_ID = '00000000-0000-4000-8000-000000000016';
/** How long after the POST the mock transcript shows the message (the real delay is a few seconds). */
const ECHO_AFTER_MS = 7000;

/** The fields of a reply the real route reads (backend/replyRoutes.ts `BODY_FIELDS`). */
const REPLY_FIELDS = ['text', 'images', 'priority', 'confirmNow', 'messageId'];

interface SentReply {
  messageId: string;
  text: string;
  priority: string;
  at: number;
  echoed: boolean;
}

/** How long a message with the "[slow]" tag waits for its answer (longer than the 2 minutes after which a pending message is drawn as unconfirmed). */
const SLOW_POST_MS = 10 * 60_000;

/**
 * A live Web session whose composer works. POST /reply is accepted after a short delay, and the transcript shows the message ECHO_AFTER_MS later (the poll with
 * `after`), as the real one does. A tag in the text holds a state that is otherwise transient: "[slow]" the POST does not answer (sending), "[fail]" the POST is
 * refused (failed), "[hold]" accepted and never echoed (sent, then unconfirmed). Mock: nothing is sent.
 */
function sendStatusScenario(): { routes: Record<string, ScenarioHandler> } {
  const id = SEND_STATUS_ID;
  const sent: SentReply[] = [];
  const rows = [row({ id, name: 'Send status', state: 'idle', status: 'idle', minutesAgo: 1, owned: true, host: 'stream-json', ownedState: 'idle' })];
  const base = routesOf({
    rows,
    entries: { [id]: [userPrompt(1, `u-${id}-1`, 'Review the migration plan'), assistantText(2, `u-${id}-2`, 'I will list the risks first.')] },
    owned: [{ ...ownedDto(id), name: 'Send status' }],
  });
  const record = (message: SentReply): ReplyStatusOk['messages'][number] => ({
    messageId: message.messageId,
    sentAt: message.at,
    text: message.text,
    imageCount: 0,
    transportId: 'socket',
    priority: message.priority,
    state: message.echoed ? 'confirmed' : 'sent',
    ui: message.echoed ? 'seen' : 'delivered',
    reason: message.echoed ? 'The transcript shows the message' : 'Written to the session socket',
    hint: '',
  });
  return {
    routes: {
      ...base,
      [`GET ${BASE}/sessions/:id/log`]: ({ query }: ScenarioRequest) => {
        if (query.get('after') === null) {
          return { body: logBody(id, [userPrompt(1, `u-${id}-1`, 'Review the migration plan'), assistantText(2, `u-${id}-2`, 'I will list the risks first.')]) };
        }
        const due = sent.filter((message) => !message.echoed && !message.text.includes('[hold]') && Date.now() - message.at >= ECHO_AFTER_MS);
        for (const message of due) {
          message.echoed = true;
        }
        const entries: LogEntry[] = due.map((message, index) => {
          const text = `Another Claude session sent a message:\n\n${message.text}\n\nThis came from another Claude session.`;
          return {
            kind: 'user-prompt',
            key: `p${10 + index}`,
            offset: (10 + index) * 100,
            timestamp: message.at + 2000,
            uuid: `u-${message.messageId}`,
            source: 'peer',
            queued: false,
            isMeta: false,
            text,
            textTruncated: false,
            textBytes: text.length,
            images: [],
            webReply: { messageId: message.messageId, text: message.text },
          };
        });
        return { body: { ...logBody(id, entries), cursor: `c-${sent.filter((message) => message.echoed).length}` } };
      },
      [`GET ${BASE}/sessions/:id/reply/status`]: () => ({ body: { ...replyStatus(id, [transport({})]), messages: sent.map(record) } }),
      [`POST ${BASE}/sessions/:id/reply`]: ({ body }: ScenarioRequest) => {
        const extra = unknownFields(body, REPLY_FIELDS);
        if (extra.length > 0) {
          return unknownBody(extra, REPLY_FIELDS);
        }
        const request = body as { text?: string; messageId?: string; priority?: string; confirmNow?: boolean };
        const text = request.text ?? '';
        if (request.priority === 'now' && request.confirmNow !== true) {
          return refusal(400, 'bad-request', "priority 'now' needs confirmNow: true", 'Ask the user first (it aborts the running tool call), then send confirmNow: true.');
        }
        // The same message id is never sent twice: the answer says so (a retry of a failed send is safe).
        const earlier = sent.find((candidate) => candidate.messageId === request.messageId);
        if (earlier !== undefined) {
          return { delayMs: 800, body: { ok: true, deliveryState: 'sent', deliveryUi: 'delivered', transportId: 'socket', deliveredAs: 'peer', handle: '', messageId: earlier.messageId, duplicate: true, auditWarning: '', imagesSaved: 0 } };
        }
        if (text.includes('[fail]')) {
          return {
            status: 502,
            delayMs: 800,
            // The top-level message is what the real route kit adds ("message. hint"): the shell fetcher throws only that, never the nested error.
            body: {
              ok: false,
              message: 'Mock: the session socket refused the message (the "[fail]" tag). Remove the tag from the message and send it again.',
              error: { code: 'transport-unavailable', message: 'Mock: the session socket refused the message (the "[fail]" tag).', hint: 'Remove the tag from the message and send it again.' },
            },
          };
        }
        const message: SentReply = { messageId: request.messageId ?? `m-${sent.length}`, text, priority: request.priority ?? 'next', at: Date.now(), echoed: false };
        sent.push(message);
        return {
          delayMs: text.includes('[slow]') ? SLOW_POST_MS : 800,
          body: { ok: true, deliveryState: 'sent', deliveryUi: 'delivered', transportId: 'socket', deliveredAs: 'peer', handle: '', messageId: message.messageId, duplicate: false, auditWarning: '', imagesSaved: 0 },
        };
      },
    },
  };
}

const ENDED_IDS = {
  daemon: '00000000-0000-4000-8000-000000000031',
  user: '00000000-0000-4000-8000-000000000032',
  crash1: '00000000-0000-4000-8000-000000000033',
  crashSignal: '00000000-0000-4000-8000-000000000034',
  killed: '00000000-0000-4000-8000-000000000035',
  spawn: '00000000-0000-4000-8000-000000000036',
  interrupted: '00000000-0000-4000-8000-000000000037',
  notResumable: '00000000-0000-4000-8000-000000000038',
  unknownCause: '00000000-0000-4000-8000-000000000039',
  web: '00000000-0000-4000-8000-000000000040',
  terminal: '00000000-0000-4000-8000-000000000041',
  background: '00000000-0000-4000-8000-000000000042',
};

const TRANSPORT_SWITCH_ID = '00000000-0000-4000-8000-000000000060';

/**
 * A live Web session whose composer has two transports (socket, hc). PUT /reply/transport sets the override of the session, which the next GET /reply/status
 * shows as selected (null follows the default, socket at first). PUT /reply/transport/default ("Make default") changes that default, which the next status shows
 * (an unknown transport is refused as the real route does). As the real route: without `probe=all` only the selected transport is probed (the other reads
 * "Checking..."), with it every transport is. Mock: nothing is stored anywhere but in this scenario.
 */
function transportSwitchScenario(): { routes: Record<string, ScenarioHandler> } {
  const id = TRANSPORT_SWITCH_ID;
  const known = ['socket', 'hc'];
  let override: string | null = null;
  let defaultId = 'socket';
  const base = routesOf({
    rows: [row({ id, name: 'Transport switch', state: 'idle', status: 'idle', minutesAgo: 1, owned: true, host: 'stream-json', ownedState: 'idle' })],
    entries: { [id]: [userPrompt(1, `u-${id}-1`, 'Review the migration plan'), assistantText(2, `u-${id}-2`, 'I will list the risks first.')] },
    owned: [{ ...ownedDto(id), name: 'Transport switch' }],
  });
  return {
    routes: {
      ...base,
      [`GET ${BASE}/sessions/:id/reply/status`]: ({ query }: ScenarioRequest) => {
        const selectedId = override ?? defaultId;
        const probeAll = query.get('probe') === 'all';
        const hc = transport({ transportId: 'hc', description: 'herdr-core terminal (typed)', kind: 'typed', deliveredAs: 'typed', deliveredAsText: 'typed prompt (as the user)', reason: 'The terminal t21 answers', isDefault: false });
        const transports = [transport({}), hc].map((entry) => ({
          ...entry,
          selected: entry.transportId === selectedId,
          isDefault: entry.transportId === defaultId,
          sessionOverride: override !== null && entry.transportId === override,
          probed: probeAll || entry.transportId === selectedId,
        }));
        return { body: { ...replyStatus(id, transports), selectedTransportId: selectedId, defaultTransportId: defaultId, selectedFrom: override === null ? 'default' : 'session', sessionOverrideTransportId: override } };
      },
      [`PUT ${BASE}/reply/transport/default`]: ({ body }: ScenarioRequest) => {
        const requested = (body as { transportId?: unknown } | undefined)?.transportId;
        if (typeof requested !== 'string' || !known.includes(requested)) {
          return refusal(400, 'unknown-transport', `'${String(requested)}' is not a transport of this module`, `The transports are ${known.join(', ')}.`);
        }
        defaultId = requested;
        return { body: { ok: true, defaultTransportId: defaultId } };
      },
      [`PUT ${BASE}/sessions/:id/reply/transport`]: ({ body }: ScenarioRequest) => {
        const extra = unknownFields(body, ['transportId']);
        if (extra.length > 0) {
          return unknownBody(extra, ['transportId']);
        }
        const requested = (body as { transportId?: unknown } | undefined)?.transportId;
        if (requested !== null && (typeof requested !== 'string' || !known.includes(requested))) {
          return refusal(400, 'unknown-transport', `'${String(requested)}' is not a transport of this module`, `The transports are ${known.join(', ')}.`);
        }
        override = requested;
        return { body: { ok: true, sessionId: id, selectedTransportId: override ?? defaultId, sessionOverrideTransportId: override, defaultTransportId: defaultId } };
      },
    },
  };
}

interface EndedCase {
  id: string;
  name: string;
  exit: OwnedExitDto;
  resumable: boolean;
  note?: string;
}

function exitOf(partial: Partial<OwnedExitDto>): OwnedExitDto {
  return { cause: 'exited', code: 0, signal: null, by: 'self', stderrTail: '', at: Date.now() - 5 * MINUTE, ...partial };
}

const ENDED_CASES: EndedCase[] = [
  { id: ENDED_IDS.daemon, name: 'Ended: daemon shutdown', exit: exitOf({ by: 'daemon-shutdown' }), resumable: true },
  { id: ENDED_IDS.user, name: 'Ended: you stopped it', exit: exitOf({ by: 'user' }), resumable: true },
  { id: ENDED_IDS.crash1, name: 'Ended: crashed, exit code 1', exit: exitOf({ cause: 'crashed', code: 1, stderrTail: 'Error: out of memory\n    at main (cli.js:1:1)' }), resumable: true },
  { id: ENDED_IDS.crashSignal, name: 'Ended: crashed on a signal', exit: exitOf({ cause: 'crashed', code: null, signal: 'SIGSEGV' }), resumable: true },
  { id: ENDED_IDS.killed, name: 'Ended: killed by a signal', exit: exitOf({ cause: 'killed', code: null, signal: 'SIGKILL' }), resumable: true },
  { id: ENDED_IDS.spawn, name: 'Ended: could not start', exit: exitOf({ cause: 'spawn-failed', code: null, stderrTail: 'spawn claude ENOENT' }), resumable: true },
  { id: ENDED_IDS.notResumable, name: 'Ended: not resumable', exit: exitOf({}), resumable: false, note: 'Mock note of the daemon: the transcript of this session is gone, so it cannot be resumed.' },
  { id: ENDED_IDS.unknownCause, name: 'Ended: unknown cause', exit: exitOf({ cause: 'oom-reaped', code: null }), resumable: true },
];

function endedScenario(): { routes: Record<string, ScenarioHandler> } {
  const rows: SessionRowDto[] = [];
  const owned: OwnedSessionDto[] = [];
  const entries: Record<string, LogEntry[]> = {};
  const add = (id: string, name: string, dto: Partial<OwnedSessionDto>, ownedState: SessionRowDto['ownedState'], alive: boolean): void => {
    const hostKind = dto.hostKind ?? 'stream-json';
    rows.push(row({ id, name, state: alive ? 'idle' : 'ended', status: alive ? 'idle' : String(ownedState), minutesAgo: 5, owned: true, host: hostKind, ownedState, alive }));
    owned.push({ ...ownedDto(id), name, ...dto });
    entries[id] = [userPrompt(1, `u-${id}-1`, 'Review the migration plan'), assistantText(2, `u-${id}-2`, 'I will list the risks first.')];
  };
  for (const item of ENDED_CASES) {
    add(item.id, item.name, { status: 'exited', state: 'exited', resumable: item.resumable, exit: item.exit, ...(item.note === undefined ? {} : { note: item.note }) }, 'exited', false);
  }
  add(ENDED_IDS.interrupted, 'Ended: interrupted', { status: 'interrupted', state: 'interrupted', resumable: true, interruptedAt: Date.now() - 5 * MINUTE }, 'interrupted', false);
  add(ENDED_IDS.web, 'Host: Web', { hostKind: 'stream-json', state: 'idle' }, 'idle', true);
  add(ENDED_IDS.terminal, 'Host: Terminal', { hostKind: 'hc', state: 'idle' }, 'idle', true);
  add(ENDED_IDS.background, 'Host: Background', { hostKind: 'bg', state: 'idle', bgState: 'working' }, 'idle', true);
  return { routes: routesOf({ rows, entries, owned }) };
}

const DAEMON_DOWN_ID = '00000000-0000-4000-8000-000000000061';
const DAEMON_START_FAILS = { delayMs: 1500, ...refusal(409, 'cli-bundle-unknown', '~/.config/agent-manager/cli-bundle.json does not exist: the module does not know where the agent-manager CLI is', 'run: agent-manager cli register, then try again. Or start it by hand: agent-manager start --detach') };
const DAEMON_START_HELD = { delayMs: 60 * 60_000, body: { ok: true, started: true, alreadyRunning: false, pid: 4242 } };
const DAEMON_START_OK = { delayMs: 1500, body: { ok: true, started: true, alreadyRunning: false, pid: 4242, logFile: '~/.config/agent-manager/logs/daemon-2026-12-11.log' } };

/**
 * The daemon is down (GET /sessions says so) with one ended owned row; POST /daemon/start answers `start` (a mock: nothing is started). `daemonUp`: a start that succeeds brings
 * the daemon up (the next GET /sessions answers without `ownedError`, as the page sees it at its next poll); false: the mock daemon stays down.
 */
function daemonStartScenario(start: { delayMs: number; status?: number; body: unknown }, daemonUp = false): { routes: Record<string, ScenarioHandler> } {
  const ownedError: ApiError = { code: 'daemon-not-running', message: 'The agent-manager daemon is not running', hint: 'Start it with the button.' };
  const data: ScenarioData = {
    rows: [row({ id: DAEMON_DOWN_ID, name: 'Daemon down', state: 'ended', status: 'exited', minutesAgo: 5, owned: true, host: 'stream-json', ownedState: 'exited', alive: false })],
    entries: { [DAEMON_DOWN_ID]: [userPrompt(1, `u-${DAEMON_DOWN_ID}-1`, 'Review the migration plan'), assistantText(2, `u-${DAEMON_DOWN_ID}-2`, 'I will list the risks first.')] },
    owned: [{ ...ownedDto(DAEMON_DOWN_ID), name: 'Daemon down', status: 'exited', state: 'exited', resumable: true }],
    ownedError,
  };
  const routes = routesOf(data);
  return {
    routes: {
      ...routes,
      // The daemon is down for the models too (the hint of the Model field of the New session dialog must not repeat a command).
      [`GET ${BASE}/models`]: () => ({ body: { ok: false, error: ownedError, errorText: `${ownedError.message}. ${ownedError.hint}` } }),
      [`POST ${BASE}/daemon/start`]: () => {
        if (daemonUp && start.status === undefined) {
          delete data.ownedError;
        }
        return start;
      },
    },
  };
}

const ACTION_IDS = {
  handover: '00000000-0000-4000-8000-000000000051',
  resume: '00000000-0000-4000-8000-000000000052',
  stop: '00000000-0000-4000-8000-000000000053',
  interrupt: '00000000-0000-4000-8000-000000000054',
};

/** How long a held action does not answer: longer than any sitting, so the in-flight state stays until the page is reloaded. */
const HELD_ACTION_MS = 60 * 60_000;

/**
 * Four owned sessions, one per action of the header whose request never answers: the page stays in the "action in flight" state (banner above the composer, Send
 * disabled with its reason). The reply status answers at once, so Send is not blocked by "checking". Mock: nothing is handed over, resumed, stopped or interrupted.
 */
function ownedActionsScenario(): { routes: Record<string, ScenarioHandler> } {
  const rows: SessionRowDto[] = [];
  const owned: OwnedSessionDto[] = [];
  const entries: Record<string, LogEntry[]> = {};
  const add = (id: string, name: string, input: Partial<RowInput>, dto: Partial<OwnedSessionDto>): void => {
    rows.push(row({ id, name, state: 'idle', status: 'idle', minutesAgo: 1, owned: true, host: 'stream-json', ownedState: 'idle', ...input }));
    owned.push({ ...ownedDto(id), name, state: 'idle', ...dto });
    entries[id] = [userPrompt(1, `u-${id}-1`, 'Review the migration plan'), assistantText(2, `u-${id}-2`, 'I will list the risks first.')];
  };
  add(ACTION_IDS.handover, 'Action: hand over', { readiness: { state: 'free', reasons: [] } }, {});
  add(ACTION_IDS.resume, 'Action: resume', { state: 'ended', status: 'exited', ownedState: 'exited', alive: false }, { status: 'exited', state: 'exited', resumable: true, exit: exitOf({ by: 'user' }) });
  add(ACTION_IDS.stop, 'Action: stop', {}, {});
  add(ACTION_IDS.interrupt, 'Action: interrupt', { state: 'working', status: 'busy', ownedState: 'running' }, { state: 'running' });
  const held = (): { delayMs: number; body: { ok: true } } => ({ delayMs: HELD_ACTION_MS, body: { ok: true } });
  return {
    routes: {
      ...routesOf({ rows, entries, owned }),
      [`POST ${BASE}/owned/:id/switch`]: held,
      [`POST ${BASE}/owned/:id/resume`]: held,
      [`POST ${BASE}/owned/:id/stop`]: held,
      [`POST ${BASE}/owned/:id/interrupt`]: held,
    },
  };
}

/** The answer after the PIN and the plugin or the daemon took a moment: long enough to see the busy state of the button. */
function withDelay<T extends object>(answer: T): T & { delayMs: number } {
  return { delayMs: 800, ...answer };
}

/** A reason with this tag holds the answer of an Add bypass for an hour: the dialog stays on its busy state (the button loading, nothing else). */
const HOLD_TAG = '[hold]';
const HELD_MS = 60 * 60_000;
function withHold<T extends object>(rationale: unknown, answer: T): T & { delayMs: number } {
  return typeof rationale === 'string' && rationale.includes(HOLD_TAG) ? { ...answer, delayMs: HELD_MS } : withDelay(answer);
}

/**
 * A refusal as the shell fetcher gives it to a page action: the nested error of the route (`error`), and the top-level "message. hint" the fetcher throws
 * (`forShellFetcher` of backend/routeKit.ts; a code the page acts on is marked in front of it).
 */
function refusal(status: number, code: string, message: string, hint: string): { status: number; body: { ok: false; error: { code: string; message: string; hint: string }; message: string } } {
  return { status, body: { ok: false, error: { code, message, hint }, message: markMessage(code, `${message}. ${hint}`) } };
}

/** The body fields the route does not know (empty when the body is fine), so the mock refuses a payload the real route would refuse. */
function unknownFields(body: unknown, known: readonly string[]): string[] {
  if (typeof body !== 'object' || body === null) {
    return [];
  }
  return Object.keys(body).filter((key) => !known.includes(key));
}

/** The fields of a request body (empty when it is not an object), to read them one by one without a cast. */
function fieldsOf(body: unknown): Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body) ? Object.fromEntries(Object.entries(body)) : {};
}

const unknownBody = (fields: string[], known: readonly string[]): ReturnType<typeof refusal> =>
  refusal(400, 'bad-request', `Unknown field(s) in the body: ${fields.map((key) => `'${key}'`).join(', ')}`, known.length === 0 ? 'This route takes no body.' : `The only field(s): ${known.join(', ')}.`);

const WRITE_IDS = {
  live: '00000000-0000-4000-8000-000000000090',
  running: '00000000-0000-4000-8000-000000000091',
  ended: '00000000-0000-4000-8000-000000000092',
  leftover: '00000000-0000-4000-8000-000000000093',
  refusedLive: '00000000-0000-4000-8000-000000000094',
  refusedEnded: '00000000-0000-4000-8000-000000000095',
};

const PERMISSION_MODES = ['default', 'acceptEdits', 'plan', 'bypassPermissions'];

const WRITES_LIVE: { input: Partial<RowInput>; dto: Partial<OwnedSessionDto> } = { input: {}, dto: { state: 'idle' } };
const WRITES_RUNNING: { input: Partial<RowInput>; dto: Partial<OwnedSessionDto> } = { input: { state: 'working', status: 'busy', ownedState: 'running' }, dto: { state: 'running' } };
const writesEnded = (dto: Partial<OwnedSessionDto> = {}): { input: Partial<RowInput>; dto: Partial<OwnedSessionDto> } => ({
  input: { state: 'ended', status: 'exited', ownedState: 'exited', alive: false },
  dto: { status: 'exited', state: 'exited', resumable: true, exit: exitOf({ by: 'user' }), ...dto },
});

/**
 * The writes of the owned bar (Interrupt, Stop, Resume, Forget, permission mode), answered as the daemon would and CHANGING the data, so the page shows the result at its next
 * read: Stop ends the session (the row and the daemon record say exited, Resume is offered), Resume brings it back (a session with a leftover process refuses until the
 * request carries `acknowledgeLeftover`), Interrupt ends the running turn, Forget removes the session from the list, the permission mode is the one the select shows afterwards.
 * The two "Refused" rows answer every write with a refusal (message and hint), to see the text under the buttons and in the dialogs. Mock: nothing is really stopped.
 */
function ownedWritesScenario(): { routes: Record<string, ScenarioHandler> } {
  const rows: SessionRowDto[] = [];
  const owned: OwnedSessionDto[] = [];
  const entries: Record<string, LogEntry[]> = {};
  const names = new Map<string, string>();
  const refused = new Set<string>([WRITE_IDS.refusedLive, WRITE_IDS.refusedEnded]);
  // The session in the state given: the row of the list and the daemon record are replaced together (the page reads both).
  const place = (id: string, state: { input: Partial<RowInput>; dto: Partial<OwnedSessionDto> }, name = names.get(id) ?? id): OwnedSessionDto => {
    names.set(id, name);
    const nextRow = row({ id, name, state: 'idle', status: 'idle', minutesAgo: 1, owned: true, host: 'stream-json', ownedState: 'idle', ...state.input });
    const nextDto: OwnedSessionDto = { ...ownedDto(id), name, ...state.dto };
    const at = rows.findIndex((candidate) => candidate.sessionId === id);
    if (at === -1) {
      rows.push(nextRow);
      owned.push(nextDto);
      entries[id] = [userPrompt(1, `u-${id}-1`, 'Review the migration plan'), assistantText(2, `u-${id}-2`, 'I will list the risks first.')];
    } else {
      rows[at] = nextRow;
      owned[owned.findIndex((candidate) => candidate.id === id)] = nextDto;
    }
    return nextDto;
  };
  place(WRITE_IDS.live, WRITES_LIVE, 'Write: live (stop, mode)');
  place(WRITE_IDS.running, WRITES_RUNNING, 'Write: running (interrupt)');
  place(WRITE_IDS.ended, writesEnded(), 'Write: ended (resume, forget)');
  place(WRITE_IDS.leftover, writesEnded({ leftoverPid: 4321 }), 'Write: ended, old process may still run (resume asks)');
  place(WRITE_IDS.refusedLive, WRITES_RUNNING, 'Refused: live (every write fails)');
  place(WRITE_IDS.refusedEnded, writesEnded(), 'Refused: ended (every write fails)');

  const dtoOf = (id: string): OwnedSessionDto | undefined => owned.find((candidate) => candidate.id === id);
  // The refusals of the daemon: an unknown session, a session in a state that cannot take the action.
  const gate = (id: string, live: boolean): ReturnType<typeof refusal> | undefined => {
    const found = dtoOf(id);
    if (found === undefined) {
      return refusal(404, 'owned-not-found', `The daemon has no session ${id}`, 'Reload the page: the list is out of date.');
    }
    if (refused.has(id)) {
      return refusal(409, 'daemon-refused', 'The daemon refused the request (mock of a failing daemon)', 'Retry in a moment; the refusal is the point of this row.');
    }
    if (live && found.status !== 'live') {
      return refusal(409, 'session-not-live', 'The session is not live', 'Reload the page.');
    }
    if (!live && found.status === 'live') {
      return refusal(409, 'session-live', 'The session is still live', 'Reload the page.');
    }
    return undefined;
  };

  return {
    routes: {
      ...routesOf({ rows, entries, owned }),
      [`POST ${BASE}/owned/:id/interrupt`]: ({ params, body }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const extra = unknownFields(body, []);
        const refuse = extra.length > 0 ? unknownBody(extra, []) : gate(id, true);
        if (refuse !== undefined) {
          return withDelay(refuse);
        }
        if (dtoOf(id)?.state === 'running') {
          place(id, WRITES_LIVE);
        }
        return withDelay({ body: { ok: true, sessionId: id, stillQueued: [], cancelled: [] } });
      },
      [`POST ${BASE}/owned/:id/stop`]: ({ params, body }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const extra = unknownFields(body, []);
        const refuse = extra.length > 0 ? unknownBody(extra, []) : gate(id, true);
        if (refuse !== undefined) {
          return withDelay(refuse);
        }
        return withDelay({ body: { ok: true, session: place(id, writesEnded()) } });
      },
      [`POST ${BASE}/owned/:id/resume`]: ({ params, body }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const extra = unknownFields(body, ['acknowledgeLeftover']);
        const refuse = extra.length > 0 ? unknownBody(extra, ['acknowledgeLeftover']) : gate(id, false);
        if (refuse !== undefined) {
          return withDelay(refuse);
        }
        if (dtoOf(id)?.leftoverPid !== undefined && (body as { acknowledgeLeftover?: unknown } | undefined)?.acknowledgeLeftover !== true) {
          return withDelay(refusal(409, 'leftover-running', `A claude process of the old daemon (pid ${dtoOf(id)?.leftoverPid}) may still run for this session`, 'Check that it is gone, then resume again and acknowledge it.'));
        }
        return withDelay({ body: { ok: true, session: place(id, WRITES_LIVE) } });
      },
      [`POST ${BASE}/owned/:id/forget`]: ({ params, body }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const extra = unknownFields(body, []);
        const refuse = extra.length > 0 ? unknownBody(extra, []) : gate(id, false);
        if (refuse !== undefined) {
          return withDelay(refuse);
        }
        rows.splice(rows.findIndex((candidate) => candidate.sessionId === id), 1);
        owned.splice(owned.findIndex((candidate) => candidate.id === id), 1);
        return withDelay({ body: { ok: true, id } });
      },
      [`POST ${BASE}/owned/:id/permission-mode`]: ({ params, body }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const extra = unknownFields(body, ['mode']);
        const mode = (body as { mode?: unknown } | undefined)?.mode;
        const refuse = extra.length > 0 ? unknownBody(extra, ['mode']) : gate(id, true);
        if (refuse !== undefined) {
          return withDelay(refuse);
        }
        if (typeof mode !== 'string' || !PERMISSION_MODES.includes(mode)) {
          return withDelay(refusal(400, 'bad-request', `'${String(mode)}' is not a permission mode`, `Use one of: ${PERMISSION_MODES.join(', ')}.`));
        }
        const found = dtoOf(id);
        if (found !== undefined) {
          found.permissionMode = mode;
        }
        return withDelay({ body: { ok: true, sessionId: id, mode } });
      },
    },
  };
}

const BYPASS_IDS = {
  writes: '00000000-0000-4000-8000-000000000096',
  refused: '00000000-0000-4000-8000-000000000097',
};

/** The counts of the outcomes of a grant answer. */
function countsOf(results: readonly BatchGrantResult[]): GrantsAddedDto['counts'] {
  const counts: GrantsAddedDto['counts'] = { granted: 0, refused: 0, failed: 0, 'not-attempted': 0 };
  for (const result of results) {
    counts[result.status] += 1;
  }
  return counts;
}

const BYPASS_RULES: RuleCategoryDto[] = [
  { name: 'kill', decision: 'ask', source: 'default', bypassable: true, hardcoded: false },
  // The plugin refuses it for the moment (spam lock) in the single-session mock: the state "some categories granted, one not" (or none) is reachable with it.
  { name: 'git-commit-push', decision: 'deny', source: 'default', bypassable: true, hardcoded: false },
  { name: 'rm', decision: 'deny', source: 'default', bypassable: true, hardcoded: false },
  { name: 'secrets', decision: 'deny', source: 'hardcoded', bypassable: false, hardcoded: true },
];

/** The length of each duration of a bypass, in ms (`once` has no clock: the plugin keeps it until it is used, listed here with 10 minutes). */
const GRANT_MS: Record<GrantModeDto, number> = { once: 10 * MINUTE, '10m': 10 * MINUTE, '30m': 30 * MINUTE, '4h': 240 * MINUTE };

interface StoredGrant {
  id: string;
  category: string;
  mode: GrantModeDto;
  reason: string;
  expiresAt: number;
}

/**
 * The Permissions tab with its two PIN writes, answered as the plugin would and CHANGING the data: Add bypass puts the bypass in the list of the session (the grants route and
 * the overview agree), Revoke removes it. "Bypass: writes" takes both; "Bypass: refused" answers each with the refusal of an expired PIN (message and hint), to see the text
 * in the dialog and above the list. Mock: no PIN is asked and nothing is written.
 */
function bypassWritesScenario(): { routes: Record<string, ScenarioHandler> } {
  const sessions = [
    { id: BYPASS_IDS.writes, name: 'Bypass: writes' },
    { id: BYPASS_IDS.refused, name: 'Bypass: refused' },
  ];
  const store = new Map<string, StoredGrant[]>();
  let counter = 0;
  const nextId = (): string => (0xaaaa1000 + (counter += 1)).toString(16);
  const now = Date.now();
  const grantOf = (category: string, mode: GrantModeDto, reason: string): StoredGrant => ({ id: nextId(), category, mode, reason, expiresAt: now + GRANT_MS[mode] });
  store.set(BYPASS_IDS.writes, [grantOf('rm', '30m', 'clean the build folder')]);
  store.set(BYPASS_IDS.refused, [grantOf('kill', '10m', 'stop the stuck dev server')]);
  const pinExpired = (): ReturnType<typeof refusal> => refusal(409, 'pin-expired', 'The PIN was entered more than 10 minutes ago: enter it again and retry', 'The PIN may also be locked after wrong attempts (mock of a refusal).');
  const toCli = (id: string, grant: StoredGrant): CliGrantDto => {
    const remainingMs = Math.max(0, grant.expiresAt - Date.now());
    return { id: grant.id, category: grant.category, mode: grant.mode === 'once' ? 'once' : 'ttl', sessionId: id, expiresAt: grant.expiresAt, remainingMs, remainingText: `${Math.ceil(remainingMs / MINUTE)} min`, usesLeft: grant.mode === 'once' ? 1 : null, reason: grant.reason, origin: 'ui' };
  };
  const overviewGrants = (): GrantDto[] =>
    sessions.flatMap(({ id, name }) =>
      (store.get(id) ?? []).map((grant) => ({ id: grant.id, category: grant.category, mode: grant.mode === 'once' ? 'once' : 'ttl', expiresAt: grant.expiresAt, remainingMs: Math.max(0, grant.expiresAt - Date.now()), sessionId: id, sessionName: name, project: '/work/shop', rationale: grant.reason, used: 0, maxUses: grant.mode === 'once' ? 1 : null })),
    );
  const overview = (): GuardrailsOverviewDto => ({
    ok: true,
    generatedAt: new Date().toISOString(),
    killSwitch: { active: false, path: '', errorText: '' },
    projects: [],
    sourcesText: [],
    daemonDown: false,
    grants: overviewGrants(),
    sessions: [],
    configs: [],
    problems: [],
    hiddenEntries: 0,
    rulesNote: '',
    formatVersion: 1,
  });
  const rules = (id: string): SessionRulesDto => ({ ok: true, code: '', sessionId: id, cwd: '/work/shop', cwdNote: '', configPath: '', configPresent: false, configError: '', categories: BYPASS_RULES, errorText: '' });
  return {
    routes: {
      ...routesOf({
        rows: sessions.map(({ id, name }) => row({ id, name, state: 'idle', status: 'idle', minutesAgo: 2 })),
        entries: Object.fromEntries(sessions.map(({ id }) => [id, [userPrompt(1, `u-${id}-1`, 'Review the migration plan'), assistantText(2, `u-${id}-2`, 'I will list the risks first.')]])),
      }),
      [`GET ${BASE}/guardrails/overview`]: () => ({ body: overview() }),
      [`GET ${BASE}/guardrails/sessions/:id/grants`]: ({ params }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const body: SessionGrantsDto = { ok: true, code: '', sessionId: id, cwd: '/work/shop', cwdNote: '', grants: (store.get(id) ?? []).map((grant) => toCli(id, grant)), errorText: '' };
        return { body };
      },
      [`GET ${BASE}/guardrails/sessions/:id/rules`]: ({ params }: ScenarioRequest) => ({ body: rules(params['id'] ?? '') }),
      [`POST ${BASE}/guardrails/grants/:id/revoke`]: ({ params, body }: ScenarioRequest) => {
        const grantId = params['id'] ?? '';
        const extra = unknownFields(body, ['sessionId']);
        if (extra.length > 0) {
          return withDelay(unknownBody(extra, ['sessionId']));
        }
        const sessionId = (body as { sessionId?: unknown } | undefined)?.sessionId;
        if (typeof sessionId !== 'string' || sessionId === '') {
          return withDelay(refusal(400, 'bad-request', `'sessionId' must be the session id, got ${JSON.stringify(sessionId) ?? 'nothing'}`, 'Send {"sessionId": "<full session id>"}.'));
        }
        if (sessionId === BYPASS_IDS.refused) {
          return withDelay(pinExpired());
        }
        const list = store.get(sessionId) ?? [];
        const found = list.find((grant) => grant.id === grantId);
        if (found === undefined) {
          return withDelay(refusal(404, 'grant-not-found', `The session has no active bypass ${grantId}`, 'It may have expired or been revoked already: refresh the list.'));
        }
        store.set(sessionId, list.filter((grant) => grant !== found));
        const revoked: GrantRevokedDto = { ok: true, id: grantId, category: found.category, sessionId, cwd: '/work/shop', auditError: '' };
        return withDelay({ body: revoked });
      },
      [`POST ${BASE}/guardrails/sessions/:id/grants`]: ({ params, body }: ScenarioRequest) => {
        const sessionId = params['id'] ?? '';
        const known = ['categories', 'mode', 'rationale'];
        const extra = unknownFields(body, known);
        if (extra.length > 0) {
          return withDelay(unknownBody(extra, known));
        }
        if (sessionId === BYPASS_IDS.refused) {
          return withDelay(pinExpired());
        }
        const { categories, mode, rationale } = (body ?? {}) as { categories?: unknown; mode?: unknown; rationale?: unknown };
        const names = Array.isArray(categories) && categories.length > 0 && categories.length <= MAX_CATEGORIES_PER_GRANT && categories.every((item) => typeof item === 'string') ? (categories as string[]) : undefined;
        if (names === undefined || new Set(names).size !== names.length) {
          return withDelay(refusal(400, 'bad-request', `'categories' must be 1 to ${MAX_CATEGORIES_PER_GRANT} distinct category names`, 'Use names of the rules, e.g. {"categories": ["rm", "kill"]}.'));
        }
        if (typeof mode !== 'string' || !(mode in GRANT_MS)) {
          return withDelay(refusal(400, 'bad-mode', `'${String(mode)}' is not a duration`, `Use one of: ${Object.keys(GRANT_MS).join(', ')}.`));
        }
        const results = names.map((category): BatchGrantResult => {
          const base = { sessionId, name: sessionId, category };
          if (!BYPASS_RULES.some((rule) => rule.name === category && rule.bypassable)) {
            return { ...base, status: 'refused', code: 'not-bypassable', text: `'${category}' cannot be bypassed: the plugin marks it as not bypassable. No bypass can lift it; only a person can change it in the plugin configuration.` };
          }
          if (category === 'git-commit-push') {
            return { ...base, status: 'refused', code: 'spam-lock', text: 'The plugin refuses new bypasses for this session for a moment: too many requests. Wait a minute and retry.' };
          }
          const grant: StoredGrant = { ...grantOf(category, mode as GrantModeDto, typeof rationale === 'string' ? rationale : ''), expiresAt: Date.now() + GRANT_MS[mode as GrantModeDto] };
          store.set(sessionId, [...(store.get(sessionId) ?? []), grant]);
          return { ...base, status: 'granted', code: '', text: `Granted ${category} (${mode})`, id: grant.id, cwd: '/work/shop' };
        });
        const added: GrantsAddedDto = { ok: true, sessionId, mode: mode as GrantModeDto, results, counts: countsOf(results) };
        return withHold(rationale, { body: added });
      },
    },
  };
}

const SLOW_RULES_COUNT = 6;
/** The first folders of the slow-rules scenario that answer at once; the others never do (held), so the progress stays on "3 of 6 folders". */
const SLOW_RULES_ANSWERED = 3;
const slowRulesId = (index: number): string => `00000000-0000-4000-8000-0000000002${String(index).padStart(2, '0')}`;

/**
 * Six sessions, each in its own folder (the batch Add bypass dialog reads the rules once per folder): the rules of the first three folders answer at once, the other three
 * are held for an hour, so the dialog HOLDS "Reading the categories from the plugin: 3 of 6 folders..." with the categories read so far and the Add bypass button off.
 * Mock: nothing is read from a plugin.
 */
function batchSlowRulesScenario(): { routes: Record<string, ScenarioHandler> } {
  const ids = Array.from({ length: SLOW_RULES_COUNT }, (_, index) => slowRulesId(index));
  const rows = ids.map((id, index) => ({ ...row({ id, name: `Slow rules: ${index + 1}`, state: 'idle', status: 'idle', minutesAgo: 2 }), cwd: `/work/slow-${index + 1}` }));
  return {
    routes: {
      ...routesOf({ rows, entries: {}, owned: [] }),
      [`GET ${BASE}/guardrails/sessions/:id/rules`]: ({ params }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const index = ids.indexOf(id);
        const body: SessionRulesDto = { ok: true, code: '', sessionId: id, cwd: `/work/slow-${index + 1}`, cwdNote: '', configPath: '', configPresent: false, configError: '', categories: BYPASS_RULES, errorText: '' };
        return index < SLOW_RULES_ANSWERED ? { body } : { delayMs: 60 * 60_000, body };
      },
    },
  };
}

/** The three sessions of the scenario "batch-bypass-link": the links of its hint name them (full ids are valid short ids). */
const LINK_IDS = ['00000000-0000-4000-8000-000000000300', '00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000302'];

/**
 * Three sessions in two folders (rules: kill, git-commit-push, rm) for the batch Add bypass dialog opened from an ADDRESS (`?bypass=<ids>&bcat=<categories>&bdur=<duration>`):
 * the link that reopens it with its choices, and the stale link that names a session that does not exist any more (the dialog says so). Mock: nothing is granted.
 */
function batchBypassLinkScenario(): { routes: Record<string, ScenarioHandler> } {
  const rows = LINK_IDS.map((id, index) => ({ ...row({ id, name: `Link: ${index + 1}`, state: 'idle', status: 'idle', minutesAgo: 2 }), cwd: index < 2 ? '/work/link-a' : '/work/link-b' }));
  return {
    routes: {
      ...routesOf({ rows, entries: {}, owned: [] }),
      [`GET ${BASE}/guardrails/sessions/:id/rules`]: ({ params }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const body: SessionRulesDto = { ok: true, code: '', sessionId: id, cwd: LINK_IDS.indexOf(id) < 2 ? '/work/link-a' : '/work/link-b', cwdNote: '', configPath: '', configPresent: false, configError: '', categories: BYPASS_RULES, errorText: '' };
        return { body };
      },
    },
  };
}

const BATCH_IDS = {
  alpha: '00000000-0000-4000-8000-000000000100',
  beta: '00000000-0000-4000-8000-000000000101',
  gamma: '00000000-0000-4000-8000-000000000102',
  delta: '00000000-0000-4000-8000-000000000103',
  epsilon: '00000000-0000-4000-8000-000000000104',
  zeta: '00000000-0000-4000-8000-000000000105',
};

type BatchBehaviour = 'ok' | 'queued' | 'refuses' | 'fails' | 'expired' | 'stale-token';

const BATCH_SESSIONS: { id: string; name: string; behaviour: BatchBehaviour; seed: { category: string; mode: GrantModeDto; reason: string } }[] = [
  { id: BATCH_IDS.alpha, name: 'Batch: alpha', behaviour: 'ok', seed: { category: 'rm', mode: '30m', reason: 'clean the build folder' } },
  { id: BATCH_IDS.beta, name: 'Batch: beta (queued)', behaviour: 'queued', seed: { category: 'rm', mode: '30m', reason: 'clean the build folder' } },
  { id: BATCH_IDS.gamma, name: 'Batch: gamma (refuses)', behaviour: 'refuses', seed: { category: 'kill', mode: '10m', reason: 'stop the stuck dev server' } },
  { id: BATCH_IDS.delta, name: 'Batch: delta (fails)', behaviour: 'fails', seed: { category: 'rm', mode: '10m', reason: 'clean the cache' } },
  { id: BATCH_IDS.epsilon, name: 'Batch: epsilon (PIN expired)', behaviour: 'expired', seed: { category: 'rm', mode: '10m', reason: 'clean the logs' } },
  { id: BATCH_IDS.zeta, name: 'Batch: zeta (module restarted)', behaviour: 'stale-token', seed: { category: 'rm', mode: '10m', reason: 'clean the logs' } },
];

/**
 * The three batch writes (send a message, add a bypass, remove bypasses) over five sessions, answered per session as the real routes do and CHANGING the data: a delivered
 * message appears in the reply status of its session, a granted bypass in its grants, a revoked one leaves them. Each session has its own behaviour: "alpha" accepts everything,
 * "beta" queues the message, "gamma" refuses, "delta" fails, "epsilon" makes the whole batch fail with "PIN expired" (the dialog then shows the error and keeps its form). The same
 * requestId answers the first results again and does nothing twice (the safe retry the dialogs rely on). Mock: nothing is sent, granted or revoked for real.
 */
function batchWritesScenario(): { routes: Record<string, ScenarioHandler> } {
  const byId = new Map(BATCH_SESSIONS.map((session) => [session.id, session] as const));
  const messages = new Map<string, ReplyStatusOk['messages']>();
  const grants = new Map<string, StoredGrant[]>();
  const answers = new Map<string, unknown>();
  let counter = 0;
  const nextId = (): string => (0xbbbb1000 + (counter += 1)).toString(16);
  for (const session of BATCH_SESSIONS) {
    grants.set(session.id, [{ id: nextId(), ...session.seed, expiresAt: Date.now() + GRANT_MS[session.seed.mode] }]);
  }
  const pinExpired = (): ReturnType<typeof refusal> => refusal(409, 'pin-expired', 'The PIN was entered more than 10 minutes ago: enter it again and retry', 'The PIN may also be locked after wrong attempts (mock of a refusal).');
  const badRequest = (message: string, hint: string): ReturnType<typeof refusal> & { delayMs: number } => withDelay(refusal(400, 'bad-request', message, hint));
  // The refusal of the real module for a token of an earlier run (backend/csrf.ts), answered at EVERY try so the state is held: the page asks once more by itself, then says it in plain words.
  const staleToken = (): ReturnType<typeof refusal> => refusal(403, 'csrf-invalid', 'The X-Agent-Manager-Csrf token is not one issued by this module run (the module restarted, or the token is wrong)', 'Fetch a new token with GET /csrf and retry once. The web UI sends it; a script must not call this route (T-08). In the web UI, reload the page.');
  const staleIn = (sessionIds: readonly string[]): boolean => sessionIds.some((id) => byId.get(id.toLowerCase())?.behaviour === 'stale-token');
  const expiredIn = (sessionIds: readonly string[]): boolean => sessionIds.some((id) => byId.get(id.toLowerCase())?.behaviour === 'expired');
  const toCli = (id: string, grant: StoredGrant): CliGrantDto => {
    const remainingMs = Math.max(0, grant.expiresAt - Date.now());
    return { id: grant.id, category: grant.category, mode: grant.mode === 'once' ? 'once' : 'ttl', sessionId: id, expiresAt: grant.expiresAt, remainingMs, remainingText: `${Math.ceil(remainingMs / MINUTE)} min`, usesLeft: grant.mode === 'once' ? 1 : null, reason: grant.reason, origin: 'ui' };
  };
  const stringList = (value: unknown): string[] | undefined => (Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string') ? (value as string[]) : undefined);

  return {
    routes: {
      ...routesOf({
        rows: BATCH_SESSIONS.map(({ id, name }) => row({ id, name, state: 'idle', status: 'idle', minutesAgo: 2, owned: true, host: 'stream-json', ownedState: 'idle' })),
        entries: Object.fromEntries(BATCH_SESSIONS.map(({ id }) => [id, [userPrompt(1, `u-${id}-1`, 'Review the migration plan'), assistantText(2, `u-${id}-2`, 'I will list the risks first.')]])),
        owned: BATCH_SESSIONS.map(({ id, name }) => ({ ...ownedDto(id), name })),
      }),
      [`GET ${BASE}/sessions/:id/reply/status`]: ({ params }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        return { body: { ...replyStatus(id, [transport({})]), messages: messages.get(id) ?? [] } };
      },
      [`GET ${BASE}/guardrails/sessions/:id/grants`]: ({ params }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const body: SessionGrantsDto = { ok: true, code: '', sessionId: id, cwd: '/work/shop', cwdNote: '', grants: (grants.get(id) ?? []).map((grant) => toCli(id, grant)), errorText: '' };
        return { body };
      },
      [`GET ${BASE}/guardrails/sessions/:id/rules`]: ({ params }: ScenarioRequest) => ({ body: { ok: true, code: '', sessionId: params['id'] ?? '', cwd: '/work/shop', cwdNote: '', configPath: '', configPresent: false, configError: '', categories: BYPASS_RULES, errorText: '' } satisfies SessionRulesDto }),
      // Registered by the real module before /sessions/:sessionId/reply; the scenario router also prefers the static segment.
      [`POST ${BASE}/sessions/batch/reply`]: ({ body }: ScenarioRequest) => {
        const known = ['ids', 'text', 'requestId'];
        const extra = unknownFields(body, known);
        if (extra.length > 0) {
          return unknownBody(extra, known);
        }
        const { ids, text, requestId } = (body ?? {}) as { ids?: unknown; text?: unknown; requestId?: unknown };
        const recipients = stringList(ids);
        if (recipients === undefined) {
          return badRequest("'ids' must be a non-empty array of session ids", 'Send {"ids": ["<session id>"], "text": "...", "requestId": "..."}.');
        }
        if (typeof text !== 'string' || text.trim() === '' || typeof requestId !== 'string' || requestId === '') {
          return badRequest("'text' and 'requestId' must be non-empty text", 'Send {"ids": ["<session id>"], "text": "...", "requestId": "..."}.');
        }
        if (staleIn(recipients)) {
          return withDelay(staleToken());
        }
        if (expiredIn(recipients)) {
          return withDelay(pinExpired());
        }
        const results = recipients.map((recipient): BatchRecipientResult => {
          const session = byId.get(recipient.toLowerCase());
          if (session === undefined) {
            return { id: recipient, name: recipient, state: 'refused', reason: `No session ${recipient} in the registry. Wait for the next refresh (5 s).` };
          }
          // A recipient that already got this requestId is never messaged again: its first answer is given back.
          const earlier = answers.get(`reply|${requestId}|${session.id}`) as BatchRecipientResult | undefined;
          if (earlier !== undefined) {
            return earlier;
          }
          const base = { id: session.id, name: session.name };
          let result: BatchRecipientResult;
          if (session.behaviour === 'refuses') {
            result = { ...base, state: 'refused', reason: 'The session socket is closed (the session is shutting down). Resume it, then send the message again.' };
          } else if (session.behaviour === 'fails') {
            result = { ...base, state: 'failed', reason: 'The transport failed: Unexpected failure: ECONNRESET. Look at the app-core output and report it.' };
          } else {
            const queued = session.behaviour === 'queued';
            messages.set(session.id, [
              ...(messages.get(session.id) ?? []),
              { messageId: `${requestId}-${session.id.slice(-3)}`, sentAt: Date.now(), text, imageCount: 0, transportId: 'socket', priority: 'next', state: 'sent', ui: queued ? 'sending' : 'delivered', reason: queued ? 'Held in the mailbox of the session' : 'Written to the session socket', hint: '' },
            ]);
            result = { ...base, state: queued ? 'queued' : 'sent', reason: '' };
          }
          answers.set(`reply|${requestId}|${session.id}`, result);
          return result;
        });
        const counts: BatchReplyOk['counts'] = { sent: 0, queued: 0, refused: 0, 'maybe-sent': 0, failed: 0 };
        for (const result of results) {
          counts[result.state] += 1;
        }
        const answer: BatchReplyOk = { ok: true, results, counts };
        return withDelay({ body: answer });
      },
      [`POST ${BASE}/guardrails/batch/grants`]: ({ body }: ScenarioRequest) => {
        const known = ['requestId', 'categories', 'mode', 'rationale', 'sessions'];
        const extra = unknownFields(body, known);
        if (extra.length > 0) {
          return withDelay(unknownBody(extra, known));
        }
        const { requestId, categories, mode, rationale, sessions } = (body ?? {}) as { requestId?: unknown; categories?: unknown; mode?: unknown; rationale?: unknown; sessions?: unknown };
        const targets = stringList(sessions);
        if (typeof requestId !== 'string' || requestId === '' || targets === undefined) {
          return badRequest("'requestId' and 'sessions' are required", 'Send {"requestId": "...", "categories": ["rm"], "mode": "10m", "rationale": "...", "sessions": ["<session id>"]}.');
        }
        const names = Array.isArray(categories) && categories.length > 0 && categories.length <= MAX_CATEGORIES_PER_GRANT && categories.every((item) => typeof item === 'string' && BYPASS_RULES.some((rule) => rule.name === item && rule.bypassable)) ? (categories as string[]) : undefined;
        if (names === undefined || new Set(names).size !== names.length) {
          return withDelay(refusal(400, 'bad-category', `'categories' must be 1 to ${MAX_CATEGORIES_PER_GRANT} distinct categories a bypass can lift`, `Use some of: ${BYPASS_RULES.filter((rule) => rule.bypassable).map((rule) => rule.name).join(', ')}.`));
        }
        if (targets.length * names.length > MAX_BATCH_GRANT_PAIRS) {
          return withDelay(refusal(400, 'bad-request', `A batch grants at most ${MAX_BATCH_GRANT_PAIRS} bypasses (sessions x categories), got ${targets.length} x ${names.length}`, 'Select fewer sessions or fewer categories.'));
        }
        if (typeof mode !== 'string' || !(mode in GRANT_MS)) {
          return withDelay(refusal(400, 'bad-mode', `'${String(mode)}' is not a duration`, `Use one of: ${Object.keys(GRANT_MS).join(', ')}.`));
        }
        if (staleIn(targets)) {
          return withDelay(staleToken());
        }
        if (expiredIn(targets)) {
          return withDelay(pinExpired());
        }
        const earlier = answers.get(`grants|${requestId}`) as BatchGrantsOk | undefined;
        if (earlier !== undefined) {
          return withDelay({ body: { ...earlier, replayed: true } });
        }
        const results = targets.flatMap((target): BatchGrantResult[] =>
          names.map((category): BatchGrantResult => {
            const session = byId.get(target.toLowerCase());
            if (session === undefined) {
              return { sessionId: target, name: target, category, status: 'refused', code: 'unknown-session', text: `No session ${target} in the registry. Wait for the next refresh (5 s).` };
            }
            const base = { sessionId: session.id, name: session.name, category };
            if (session.behaviour === 'refuses') {
              return { ...base, status: 'refused', code: 'not-bypassable', text: `The rules of /work/shop do not let a bypass lift ${category} for this session. Change the rules, or pick another category.` };
            }
            if (session.behaviour === 'fails') {
              return { ...base, status: 'failed', code: 'plugin-failed', text: 'The guardrails plugin did not answer. Check that w-guardrails is installed, then retry.' };
            }
            const grant: StoredGrant = { id: nextId(), category, mode: mode as GrantModeDto, reason: typeof rationale === 'string' ? rationale : '', expiresAt: Date.now() + GRANT_MS[mode as GrantModeDto] };
            grants.set(session.id, [...(grants.get(session.id) ?? []), grant]);
            return { ...base, status: 'granted', code: '', text: `Granted ${category} (${mode})`, id: grant.id, cwd: '/work/shop' };
          }),
        );
        const answer: BatchGrantsOk = { ok: true, requestId, categories: names, mode: mode as GrantModeDto, replayed: false, results, counts: countsOf(results) };
        answers.set(`grants|${requestId}`, answer);
        return withHold(rationale, { body: answer });
      },
      [`POST ${BASE}/guardrails/batch/revoke`]: ({ body }: ScenarioRequest) => {
        const known = ['requestId', 'items'];
        const extra = unknownFields(body, known);
        if (extra.length > 0) {
          return withDelay(unknownBody(extra, known));
        }
        const { requestId, items } = (body ?? {}) as { requestId?: unknown; items?: unknown };
        const wanted = Array.isArray(items) && items.length > 0 && items.every((item) => typeof item === 'object' && item !== null && typeof (item as { sessionId?: unknown }).sessionId === 'string' && typeof (item as { grantId?: unknown }).grantId === 'string') ? (items as { sessionId: string; grantId: string }[]) : undefined;
        if (typeof requestId !== 'string' || requestId === '' || wanted === undefined) {
          return badRequest("'requestId' and 'items' are required", 'Send {"requestId": "...", "items": [{"sessionId": "<session id>", "grantId": "<bypass id>"}]}.');
        }
        if (staleIn(wanted.map((item) => item.sessionId))) {
          return withDelay(staleToken());
        }
        if (expiredIn(wanted.map((item) => item.sessionId))) {
          return withDelay(pinExpired());
        }
        const earlier = answers.get(`revoke|${requestId}`) as BatchRevokeOk | undefined;
        if (earlier !== undefined) {
          return withDelay({ body: { ...earlier, replayed: true } });
        }
        const results = wanted.map((item): BatchRevokeResult => {
          const session = byId.get(item.sessionId.toLowerCase());
          const base = { sessionId: item.sessionId, name: session?.name ?? item.sessionId, grantId: item.grantId, category: '' };
          if (session === undefined) {
            return { ...base, status: 'refused', code: 'unknown-session', text: `No session ${item.sessionId} in the registry. Wait for the next refresh (5 s).` };
          }
          if (session.behaviour === 'refuses') {
            return { ...base, status: 'refused', code: 'grant-refused', text: 'The plugin refused to remove this bypass (it was made by the CLI of another user). Nothing was changed.' };
          }
          if (session.behaviour === 'fails') {
            return { ...base, status: 'failed', code: 'plugin-failed', text: 'The guardrails plugin did not answer. Check that w-guardrails is installed, then retry.' };
          }
          const list = grants.get(session.id) ?? [];
          const found = list.find((grant) => grant.id === item.grantId);
          if (found === undefined) {
            return { ...base, status: 'refused', code: 'grant-not-found', text: `The session has no active bypass ${item.grantId}. It may have expired or been revoked already: refresh the list.` };
          }
          grants.set(session.id, list.filter((grant) => grant !== found));
          return { ...base, category: found.category, status: 'revoked', code: '', text: `Revoked ${found.category}` };
        });
        const counts: BatchRevokeOk['counts'] = { revoked: 0, refused: 0, failed: 0 };
        for (const result of results) {
          counts[result.status] += 1;
        }
        const answer: BatchRevokeOk = { ok: true, requestId, replayed: false, results, counts };
        answers.set(`revoke|${requestId}`, answer);
        return withDelay({ body: answer });
      },
    },
  };
}

const LIST_IDS = {
  one: '00000000-0000-4000-8000-000000000110',
  two: '00000000-0000-4000-8000-000000000111',
  three: '00000000-0000-4000-8000-000000000112',
  done: '00000000-0000-4000-8000-000000000113',
  refused: '00000000-0000-4000-8000-000000000114',
};

/**
 * The list writes of the page (pin, seen, flag and unread marks, custom groups: create, rename, collapse, reorder, move, delete), answered as the real routes do and CHANGING
 * the list the page reads next: a pinned row moves to Pinned, a seen finished row goes back to idle, the marks and the group of a row show on it. The page sends the session or
 * the group id in the body too (the real routes drop that echo and refuse any other unknown field). "List: refused (every write fails)" answers each session write with the
 * text of an unwritable state file (message and hint), and a group called "Full" is refused as a full list. Mock: nothing is written anywhere.
 */
function listWritesScenario(): { routes: Record<string, ScenarioHandler> } {
  const base: SessionRowDto[] = [
    row({ id: LIST_IDS.one, name: 'List: one', state: 'idle', status: 'idle', minutesAgo: 1 }),
    row({ id: LIST_IDS.two, name: 'List: two', state: 'working', status: 'busy', minutesAgo: 2 }),
    row({ id: LIST_IDS.three, name: 'List: three', state: 'idle', status: 'idle', minutesAgo: 3 }),
    { ...row({ id: LIST_IDS.done, name: 'List: done (not seen)', state: 'done', status: 'idle', minutesAgo: 4 }), seen: false },
    row({ id: LIST_IDS.refused, name: 'List: refused (every write fails)', state: 'idle', status: 'idle', minutesAgo: 5 }),
  ];
  const pins: string[] = [];
  const marks = new Map<string, { flag: boolean; unread: boolean }>();
  const seenIds = new Set<string>();
  const groups: { dto: CustomGroupDto; members: string[] }[] = [];
  let counter = 0;
  const nextGroupId = (): string => `00000000-0000-4000-8000-0000000002${String((counter += 1)).padStart(2, '0')}`;

  const view = (): SessionRowDto[] =>
    base.map((original) => {
      const pinAt = pins.indexOf(original.sessionId);
      const mark = marks.get(original.sessionId);
      const group = groups.find((candidate) => candidate.members.includes(original.sessionId));
      return {
        ...original,
        pinned: pinAt >= 0,
        pinOrder: pinAt,
        flagged: mark?.flag ?? false,
        unread: mark?.unread ?? false,
        customGroupId: group?.dto.id ?? null,
        customGroupOrder: group === undefined ? -1 : group.members.indexOf(original.sessionId),
        // Looking at a finished session sends it back to idle until its status changes again.
        ...(original.state === 'done' && seenIds.has(original.sessionId) ? { state: 'idle' as const, seen: true } : {}),
      };
    });

  const unwritable = (): ReturnType<typeof refusal> => refusal(500, 'user-state-unwritable', 'The state file ~/.config/agent-manager/agents-user-state.json cannot be written (EACCES)', 'Check the permissions of that folder, then retry.');
  // The session of a write: refused for the "refused" row, unknown (404) when the list has no such row.
  const sessionOf = (params: Record<string, string>): { id: string } | ReturnType<typeof refusal> => {
    const id = params['id'] ?? '';
    if (id === LIST_IDS.refused) {
      return unwritable();
    }
    if (!base.some((original) => original.sessionId === id)) {
      return refusal(404, 'unknown-session', `No session ${id} in the registry`, 'It may have been removed since the page was loaded: wait for the next refresh (5 s).');
    }
    return { id };
  };
  const refused = (value: { id: string } | ReturnType<typeof refusal>): value is ReturnType<typeof refusal> => 'status' in value;
  const groupNamed = (id: string): { dto: CustomGroupDto; members: string[] } | undefined => groups.find((candidate) => candidate.dto.id === id);
  const noGroup = (id: string): ReturnType<typeof refusal> => refusal(404, 'bad-request', `No group ${id}`, 'It may have been deleted since the page was loaded (from another tab): wait for the next refresh (5 s).');
  const orderGroups = (): void => {
    groups.forEach((group, order) => {
      group.dto.order = order;
    });
  };

  return {
    routes: {
      ...routesOf({ rows: base, entries: Object.fromEntries(base.map((original) => [original.sessionId, [userPrompt(1, `u-${original.sessionId}-1`, 'Review the migration plan'), assistantText(2, `u-${original.sessionId}-2`, 'I will list the risks first.')]])) }),
      [`GET ${BASE}/sessions`]: () => ({ body: { ...sessionsBody(view()), customGroups: groups.map((group) => ({ ...group.dto })) } }),
      [`POST ${BASE}/sessions/:id/pin`]: ({ params, body }: ScenarioRequest) => {
        const found = sessionOf(params);
        if (refused(found)) {
          return found;
        }
        const extra = unknownFields(body, ['pinned']);
        if (extra.length > 0) {
          return unknownBody(extra, ['pinned']);
        }
        const pinned = (body as { pinned?: unknown } | undefined)?.pinned;
        if (typeof pinned !== 'boolean') {
          return refusal(400, 'bad-request', `'pinned' must be true or false, got ${JSON.stringify(pinned) ?? 'nothing'}`, 'Send {"pinned": true} to pin or {"pinned": false} to unpin.');
        }
        const rest = pins.filter((id) => id !== found.id);
        pins.splice(0, pins.length, ...(pinned ? [...rest, found.id] : rest));
        return { body: { ok: true, sessionId: found.id, pinned, pinnedCount: pins.length } };
      },
      [`POST ${BASE}/sessions/:id/seen`]: ({ params, body }: ScenarioRequest) => {
        const found = sessionOf(params);
        if (refused(found)) {
          return found;
        }
        const extra = unknownFields(body, []);
        if (extra.length > 0) {
          return unknownBody(extra, []);
        }
        seenIds.add(found.id);
        return { body: { ok: true, sessionId: found.id, seenAt: new Date().toISOString() } };
      },
      [`POST ${BASE}/sessions/:id/marks`]: ({ params, body }: ScenarioRequest) => {
        const found = sessionOf(params);
        if (refused(found)) {
          return found;
        }
        const extra = unknownFields(body, ['flag', 'unread']);
        if (extra.length > 0) {
          return unknownBody(extra, ['flag', 'unread']);
        }
        const fields = (body ?? {}) as { flag?: unknown; unread?: unknown };
        if (fields.flag === undefined && fields.unread === undefined) {
          return refusal(400, 'bad-request', 'The body has no mark to change', 'Send flag and/or unread (true or false).');
        }
        for (const name of ['flag', 'unread'] as const) {
          if (fields[name] !== undefined && typeof fields[name] !== 'boolean') {
            return refusal(400, 'bad-request', `'${name}' must be true or false, got ${JSON.stringify(fields[name])}`, 'Send true to set the mark and false to remove it.');
          }
        }
        const before = marks.get(found.id);
        const next = { flag: typeof fields.flag === 'boolean' ? fields.flag : (before?.flag ?? false), unread: typeof fields.unread === 'boolean' ? fields.unread : (before?.unread ?? false) };
        marks.set(found.id, next);
        return { body: { ok: true, sessionId: found.id, ...next } };
      },
      [`POST ${BASE}/sessions/:id/group`]: ({ params, body }: ScenarioRequest) => {
        const found = sessionOf(params);
        if (refused(found)) {
          return found;
        }
        const extra = unknownFields(body, ['groupId', 'beforeSessionId']);
        if (extra.length > 0) {
          return unknownBody(extra, ['groupId', 'beforeSessionId']);
        }
        const fields = (body ?? {}) as { groupId?: unknown; beforeSessionId?: unknown };
        if (!('groupId' in fields)) {
          return refusal(400, 'bad-request', "'groupId' is missing", 'Send a group id to move the session into that group, or null to take it out of its group.');
        }
        const before = typeof fields.beforeSessionId === 'string' ? fields.beforeSessionId : null;
        if (fields.groupId === null && before !== null) {
          return refusal(400, 'bad-request', "'beforeSessionId' needs a 'groupId'", 'The ungrouped agents are ordered by the page (state, workspace): there is no position to give.');
        }
        if (before === found.id) {
          return refusal(400, 'bad-request', "'beforeSessionId' is the session itself", 'Name the member the session must be placed before.');
        }
        const target = fields.groupId === null ? undefined : groupNamed(String(fields.groupId));
        if (fields.groupId !== null && target === undefined) {
          return noGroup(String(fields.groupId));
        }
        const placed = target === undefined ? [] : placeMember(target.members, found.id, before);
        if (target !== undefined && placed === undefined) {
          return refusal(409, 'bad-request', `The session ${before ?? ''} is not in the group ${target.dto.name}`, 'The group changed since the page was loaded (another tab): wait for the next refresh (5 s), then move again.');
        }
        for (const group of groups) {
          group.members = group.members.filter((member) => member !== found.id);
        }
        if (target !== undefined && placed !== undefined) {
          target.members = placed;
        }
        return { body: { ok: true, sessionId: found.id, groupId: target?.dto.id ?? null, beforeSessionId: before } };
      },
      [`POST ${BASE}/groups`]: ({ body }: ScenarioRequest) => {
        const extra = unknownFields(body, ['name', 'color']);
        if (extra.length > 0) {
          return unknownBody(extra, ['name', 'color']);
        }
        const fields = (body ?? {}) as { name?: unknown; color?: unknown };
        const name = checkGroupName(fields.name);
        if (!name.ok) {
          return refusal(400, 'bad-request', name.text, 'Type 1 to 60 characters.');
        }
        if (fields.color !== undefined && fields.color !== null && !isGroupColor(fields.color)) {
          return refusal(400, 'bad-request', `'color' must be one of ${GROUP_COLORS.join(', ')} or null, got ${JSON.stringify(fields.color)}`, 'Send null to remove the color.');
        }
        if (name.name === 'Full' || groups.length >= MAX_GROUPS) {
          return refusal(409, 'bad-request', `Too many groups (limit ${MAX_GROUPS})`, 'Delete a group you no longer use.');
        }
        const dto: CustomGroupDto = { id: nextGroupId(), name: name.name, color: fields.color === undefined ? null : fields.color, collapsed: false, order: groups.length, sort: 'manual', bodyColor: null };
        groups.push({ dto, members: [] });
        return { body: { ok: true, group: { ...dto } } };
      },
      // Before /groups/:id (a static segment first, as the real module registers them): 'order' is never a group id.
      [`POST ${BASE}/groups/order`]: ({ body }: ScenarioRequest) => {
        const extra = unknownFields(body, ['ids']);
        if (extra.length > 0) {
          return unknownBody(extra, ['ids']);
        }
        const ids = (body as { ids?: unknown } | undefined)?.ids;
        if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string')) {
          return refusal(400, 'bad-request', "'ids' must be an array of group ids", 'Send every group id once, in the new order.');
        }
        const known = groups.map((group) => group.dto.id);
        if (ids.length !== known.length || new Set(ids).size !== ids.length || !ids.every((id) => known.includes(id))) {
          return refusal(409, 'bad-request', 'The ids are not exactly the current groups', 'Another tab created or deleted a group: wait for the next refresh (5 s), then reorder again.');
        }
        const reordered = (ids as string[]).flatMap((id) => groups.filter((group) => group.dto.id === id));
        groups.splice(0, groups.length, ...reordered);
        orderGroups();
        return { body: { ok: true, ids } };
      },
      [`POST ${BASE}/groups/:id`]: ({ params, body }: ScenarioRequest) => {
        const group = groupNamed(params['id'] ?? '');
        if (group === undefined) {
          return noGroup(params['id'] ?? '');
        }
        const known = ['name', 'color', 'collapsed', 'sort', 'bodyColor'];
        const extra = unknownFields(body, known);
        if (extra.length > 0) {
          return unknownBody(extra, known);
        }
        const fields = Object.fromEntries(Object.entries(body ?? {}).filter(([key]) => key !== 'id'));
        if (Object.keys(fields).length === 0) {
          return refusal(400, 'bad-request', 'The body has no field to change', 'Send name, color (or null), collapsed, sort and/or bodyColor (or null).');
        }
        const next = { ...group.dto };
        if (fields['name'] !== undefined) {
          const name = checkGroupName(fields['name']);
          if (!name.ok) {
            return refusal(400, 'bad-request', name.text, 'Type 1 to 60 characters.');
          }
          next.name = name.name;
        }
        for (const key of ['color', 'bodyColor'] as const) {
          const value = fields[key];
          if (value !== undefined) {
            if (value !== null && !isGroupColor(value)) {
              return refusal(400, 'bad-request', `'${key}' must be one of ${GROUP_COLORS.join(', ')} or null, got ${JSON.stringify(value)}`, 'Send null to remove the color.');
            }
            next[key] = value;
          }
        }
        if (fields['collapsed'] !== undefined) {
          if (typeof fields['collapsed'] !== 'boolean') {
            return refusal(400, 'bad-request', `'collapsed' must be true or false, got ${JSON.stringify(fields['collapsed'])}`, 'Send true or false.');
          }
          next.collapsed = fields['collapsed'];
        }
        if (fields['sort'] !== undefined) {
          if (!isGroupSort(fields['sort'])) {
            return refusal(400, 'bad-request', `'sort' must be one of ${GROUP_SORTS.join(', ')}, got ${JSON.stringify(fields['sort'])}`, 'manual keeps the order of the drag and drop; the others sort the agents of the group by themselves.');
          }
          next.sort = fields['sort'];
        }
        Object.assign(group.dto, next);
        return { body: { ok: true, group: { ...group.dto } } };
      },
      [`POST ${BASE}/groups/:id/delete`]: ({ params, body }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const group = groupNamed(id);
        if (group === undefined) {
          return noGroup(id);
        }
        const extra = unknownFields(body, []);
        if (extra.length > 0) {
          return unknownBody(extra, []);
        }
        groups.splice(groups.indexOf(group), 1);
        orderGroups();
        return { body: { ok: true, id, ungrouped: group.members.length } };
      },
    },
  };
}

const COLLAPSED_RAIL_ID = '00000000-0000-4000-8000-000000000030';
const COLLAPSED_RAIL_SUBAGENTS = 265;

// The collapsed right rail of the detail: many sub-agents, 3 recent blocks, 2 active bypasses (the overview and the admin CLI route agree on them).
function collapsedRailScenario(): { routes: Record<string, ScenarioHandler> } {
  const id = COLLAPSED_RAIL_ID;
  const now = Date.now();
  const subagents: SubagentDto[] = Array.from({ length: COLLAPSED_RAIL_SUBAGENTS }, (_unused, index) => ({
    agentId: `rail${index}`,
    agentType: 'general-purpose',
    description: `Sub-agent ${index + 1}`,
    finished: true,
    status: 'finished',
    startedAt: now - 3 * 60 * MINUTE,
    lastActivityAt: now - 2 * 60 * MINUTE,
    endedAt: now - 2 * 60 * MINUTE,
    isFork: false,
    children: [],
  }));
  const blocks: GuardrailBlocksDto = { total: 9, categories: [{ category: 'rm', count: 6 }, { category: 'kill', count: 3 }], timeout: false, recent: { total: 3, categories: [{ category: 'rm', count: 2 }, { category: 'kill', count: 1 }] } };
  const grants = [
    { id: 'aaaa0001', category: 'rm', mode: 'ttl' as const, expiresAt: now + 10 * MINUTE, remainingMs: 10 * MINUTE, sessionId: id, sessionName: 'Collapsed rail', project: '/work/shop', rationale: 'clean the build folder', used: 1, maxUses: null },
    { id: 'aaaa0002', category: 'kill', mode: 'once' as const, expiresAt: now + 10 * MINUTE, remainingMs: 10 * MINUTE, sessionId: id, sessionName: 'Collapsed rail', project: '/work/shop', rationale: 'stop the stuck dev server', used: 0, maxUses: 1 },
  ];
  const overview: GuardrailsOverviewDto = {
    ok: true,
    generatedAt: new Date(now).toISOString(),
    killSwitch: { active: false, path: '', errorText: '' },
    projects: [],
    sourcesText: [],
    daemonDown: false,
    grants,
    sessions: [],
    configs: [],
    problems: [],
    hiddenEntries: 0,
    rulesNote: '',
    formatVersion: 1,
  };
  const cli: SessionGrantsDto = {
    ok: true,
    code: '',
    sessionId: id,
    cwd: '/work/shop',
    cwdNote: '',
    grants: grants.map((grant) => ({ id: grant.id, category: grant.category, mode: grant.mode, sessionId: id, expiresAt: grant.expiresAt, remainingMs: grant.remainingMs, remainingText: '10 min', usesLeft: grant.maxUses === null ? null : grant.maxUses - grant.used, reason: grant.rationale, origin: 'ui' })),
    errorText: '',
  };
  return {
    routes: {
      ...routesOf({
        rows: [row({ id, name: 'Collapsed rail', state: 'idle', status: 'idle', minutesAgo: 2, guardrailBlocks: blocks })],
        entries: { [id]: [userPrompt(1, `u-${id}-1`, 'Fan out the review'), assistantText(2, `u-${id}-2`, 'All the sub-agents are done.')] },
        subagents: { [id]: subagents },
      }),
      [`GET ${BASE}/guardrails/overview`]: () => ({ body: overview }),
      [`GET ${BASE}/guardrails/sessions/:id/grants`]: () => ({ body: cli }),
    },
  };
}

const BACKGROUND_IDS = {
  tasks: '00000000-0000-4000-8000-000000000061',
  older: '00000000-0000-4000-8000-000000000062',
  failed: '00000000-0000-4000-8000-000000000063',
};

// Background tasks not seen finished (#236): the right rail lists them under the sub-agents; each state of the section has its own row.
function backgroundScenario(): { routes: Record<string, ScenarioHandler> } {
  const startedAt = Date.now() - 95 * MINUTE;
  const older = 'Older tasks could not be checked: the transcript is too large to read back to its start, so a task started before the part read is not listed.';
  const background: Record<string, Omit<BackgroundTasksOk, 'sessionId'> | ApiFailure> = {
    [BACKGROUND_IDS.tasks]: {
      ok: true,
      reachedStart: true,
      note: '',
      tasks: [
        { id: 'toolu_bg_1', name: 'Bash', summary: 'npm run dev -- --port 5173', startedAt },
        { id: 'toolu_bg_2', name: 'Monitor', summary: 'tail -f logs/server.log | grep -i error --line-buffered (a summary long enough to be cut by the width of the panel)', startedAt: startedAt + 20 * MINUTE },
        { id: 'toolu_bg_3', name: 'Bash', summary: 'queue wait ci abc1234 --cli-foreground' },
      ],
    },
    [BACKGROUND_IDS.older]: { ok: true, reachedStart: false, note: older, tasks: [{ id: 'toolu_bg_4', name: 'Bash', summary: 'npm run watch', startedAt }] },
    [BACKGROUND_IDS.failed]: { ok: false, error: { code: 'transcript-unreadable', message: 'The transcript cannot be read: permission denied', hint: 'Check the file and its permissions, then reload; report it when it persists.' } },
  };
  const names: [string, string][] = [
    [BACKGROUND_IDS.tasks, 'Background tasks'],
    [BACKGROUND_IDS.older, 'Background: older not checked'],
    [BACKGROUND_IDS.failed, 'Background: unreadable'],
  ];
  return {
    routes: routesOf({
      rows: names.map(([id, name]) => row({ id, name, state: 'idle', status: 'idle', minutesAgo: 2 })),
      entries: Object.fromEntries(names.map(([id]) => [id, [userPrompt(1, `u-${id}-1`, 'Start the dev server and watch the logs'), assistantText(2, `u-${id}-2`, 'The dev server and the log monitor are started.')]])),
      background,
    }),
  };
}

const QUEUED_ID = '00000000-0000-4000-8000-000000000071';

function queueLine(index: number, operation: string, extra: Record<string, unknown> = {}): LogEntry {
  return { key: `q${index}`, offset: index * 100, timestamp: Date.now() - (20 - index) * MINUTE, kind: 'queue-operation', operation, ...extra } as unknown as LogEntry;
}

// The person's messages typed while the agent was busy: one row each, its state held (waiting, read mid-turn, started), and a task notification that keeps its plain row.
function queuedMessagesScenario(): { routes: Record<string, ScenarioHandler> } {
  const text = (preview: string): Record<string, unknown> => ({ contentKind: 'text', contentPreview: preview });
  const entries: LogEntry[] = [
    userPrompt(1, 'u-queued-1', 'Refactor the log viewer'),
    queueLine(2, 'enqueue', text('also keep the tests green')),
    queueLine(3, 'remove', { ...text('also keep the tests green'), reason: 'absorbed_mid_turn' }),
    queueLine(4, 'enqueue', text('then update the docs')),
    queueLine(5, 'dequeue'),
    queueLine(6, 'enqueue', { contentKind: 'task-notification', contentPreview: '<task-notification>Background command finished</task-notification>' }),
    queueLine(7, 'enqueue', text('and rename the helper')),
    assistantText(8, 'u-queued-8', 'Working on the refactor.'),
  ];
  return { routes: routesOf({ rows: [row({ id: QUEUED_ID, name: 'Queued messages', state: 'working', status: 'busy', minutesAgo: 0 })], entries: { [QUEUED_ID]: entries } }) };
}

/**
 * The rows and records of a mock daemon that a write changes. `place` puts a session in the state given, replacing its row of the list and its daemon record together (the page
 * reads both); a session the daemon never listed is added.
 */
interface OwnedStore {
  rows: SessionRowDto[];
  owned: OwnedSessionDto[];
  entries: Record<string, LogEntry[]>;
  place: (id: string, state: { input: Partial<RowInput>; dto: Partial<OwnedSessionDto> }, name?: string) => OwnedSessionDto;
  dtoOf: (id: string) => OwnedSessionDto | undefined;
  rowOf: (id: string) => SessionRowDto | undefined;
  /** Changes fields of the row of the list only (the daemon record is not touched). */
  patchRow: (id: string, patch: Partial<SessionRowDto>) => void;
}

function ownedStore(): OwnedStore {
  const rows: SessionRowDto[] = [];
  const owned: OwnedSessionDto[] = [];
  const entries: Record<string, LogEntry[]> = {};
  const names = new Map<string, string>();
  const place: OwnedStore['place'] = (id, state, name = names.get(id) ?? id) => {
    names.set(id, name);
    const nextRow = row({ id, name, state: 'idle', status: 'idle', minutesAgo: 1, owned: true, host: 'stream-json', ownedState: 'idle', ...state.input });
    const nextDto: OwnedSessionDto = { ...ownedDto(id), name, ...state.dto };
    const at = rows.findIndex((candidate) => candidate.sessionId === id);
    if (at === -1) {
      rows.push(nextRow);
      owned.push(nextDto);
      entries[id] = [userPrompt(1, `u-${id}-1`, 'Review the migration plan'), assistantText(2, `u-${id}-2`, 'I will list the risks first.')];
    } else {
      rows[at] = nextRow;
      owned[owned.findIndex((candidate) => candidate.id === id)] = nextDto;
    }
    return nextDto;
  };
  return {
    rows,
    owned,
    entries,
    place,
    dtoOf: (id) => owned.find((candidate) => candidate.id === id),
    rowOf: (id) => rows.find((candidate) => candidate.sessionId === id),
    patchRow: (id, patch) => {
      const at = rows.findIndex((candidate) => candidate.sessionId === id);
      if (at !== -1) {
        rows[at] = { ...rows[at]!, ...patch };
      }
    },
  };
}

/** The id of the n-th session a mock daemon starts (above every fixed id of this file). */
const startedId = (n: number): string => `00000000-0000-4000-8000-${String(900 + n).padStart(12, '0')}`;

const unknownSession = (id: string): ReturnType<typeof refusal> => refusal(404, 'session-not-found', `The daemon has no session ${id}`, 'Reload the page: the list is out of date.');
const daemonRefused = (): ReturnType<typeof refusal> => refusal(409, 'daemon-refused', 'The daemon refused the request (mock of a failing daemon)', 'Retry in a moment; the refusal is the point of this row.');

const LAUNCH_IDS = {
  source: '00000000-0000-4000-8000-000000000100',
  refused: '00000000-0000-4000-8000-000000000101',
};
const LAUNCH_FIELDS = ['hostKind', 'tool', 'cwd', 'model', 'permissionMode', 'name'];
const FORK_FIELDS = ['sourceSessionId', 'name', 'model', 'permissionMode', 'atMessageId', 'atMessageQuote'];
/** The folder the mock daemon refuses to start a session in. */
const REFUSED_CWD = '/work/refused';
/** The cap of live threads of one source (the daemon refuses a fourth). */
const MAX_LIVE_THREADS = 3;

const optionalText = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined);

/**
 * The New session, Fork and Thread dialogs: POST /owned/launch and POST /owned/fork (a thread is a fork with `atMessageId`), answered as the daemon would and ADDING the session
 * they start (the list and the daemon record both show it). A folder `/work/refused` is refused at launch, the row "Launch: refused source" refuses every fork, a fourth live
 * thread of one source is refused, and a thread on a message the transcript does not hold is refused. Mock: nothing is started.
 */
function launchWritesScenario(): { routes: Record<string, ScenarioHandler> } {
  const store = ownedStore();
  store.place(LAUNCH_IDS.source, WRITES_LIVE, 'Launch: source (fork, thread)');
  store.place(LAUNCH_IDS.refused, WRITES_LIVE, 'Launch: refused source (every fork fails)');
  let started = 0;
  const start = (state: { input: Partial<RowInput>; dto: Partial<OwnedSessionDto> }, name: string): OwnedSessionDto => {
    started += 1;
    return store.place(startedId(started), state, name);
  };
  return {
    routes: {
      ...routesOf({ rows: store.rows, entries: store.entries, owned: store.owned }),
      [`POST ${BASE}/owned/launch`]: ({ body }: ScenarioRequest) => {
        const extra = unknownFields(body, LAUNCH_FIELDS);
        if (extra.length > 0) {
          return withDelay(unknownBody(extra, LAUNCH_FIELDS));
        }
        const request = fieldsOf(body);
        const cwd = optionalText(request['cwd']);
        if (cwd === undefined) {
          return withDelay(refusal(400, 'invalid-field', 'cwd is required', 'Give the absolute path of an existing folder.'));
        }
        const hostKind = request['hostKind'];
        if (hostKind !== 'stream-json' && hostKind !== 'hc') {
          return withDelay(refusal(400, 'invalid-field', `hostKind ${JSON.stringify(hostKind)} is not valid`, "Use 'stream-json' (Web) or 'hc' (a herdr-core terminal)."));
        }
        if (cwd === REFUSED_CWD) {
          return withDelay(refusal(409, 'daemon-refused', `The daemon refused to start a session in ${cwd} (mock)`, 'Choose another folder.'));
        }
        const model = optionalText(request['model']);
        const permissionMode = optionalText(request['permissionMode']);
        const name = optionalText(request['name']) ?? cwd.split('/').filter((part) => part !== '').pop() ?? cwd;
        const session = start({ input: { host: hostKind }, dto: { hostKind, cwd, state: 'idle', ...(model === undefined ? {} : { model }), ...(permissionMode === undefined ? {} : { permissionMode }), ...(hostKind === 'hc' ? { hcAddress: 't7' } : {}) } }, name);
        return withDelay({ body: { ok: true, session } });
      },
      [`POST ${BASE}/owned/fork`]: ({ body }: ScenarioRequest) => {
        const extra = unknownFields(body, FORK_FIELDS);
        if (extra.length > 0) {
          return withDelay(unknownBody(extra, FORK_FIELDS));
        }
        const request = fieldsOf(body);
        const sourceId = optionalText(request['sourceSessionId']);
        if (sourceId === undefined) {
          return withDelay(refusal(400, 'invalid-field', 'sourceSessionId is required', 'Send the id of the session to fork.'));
        }
        const source = store.dtoOf(sourceId);
        if (source === undefined) {
          return withDelay(unknownSession(sourceId));
        }
        if (sourceId === LAUNCH_IDS.refused) {
          return withDelay(daemonRefused());
        }
        const anchor = optionalText(request['atMessageId']);
        if (anchor !== undefined) {
          if (!(store.entries[sourceId] ?? []).some((entry) => 'uuid' in entry && entry.uuid === anchor)) {
            return withDelay(refusal(404, 'fork-anchor-not-found', `The transcript of ${sourceId} has no message ${anchor}`, 'Reload the log and start the thread on a message that is listed.'));
          }
          if (store.owned.filter((candidate) => candidate.forkedFrom === sourceId && candidate.forkedAtMessage !== undefined).length >= MAX_LIVE_THREADS) {
            return withDelay(refusal(409, 'too-many-threads', `This session already has ${MAX_LIVE_THREADS} live threads`, 'Stop one of its threads first.'));
          }
        }
        const model = optionalText(request['model']);
        const permissionMode = optionalText(request['permissionMode']);
        // What came from the record and not from the body: the answer says so, nothing is defaulted silently.
        const inherited = {
          ...(model === undefined && source.model !== undefined ? { model: source.model } : {}),
          ...(permissionMode === undefined && source.permissionMode !== undefined ? { permissionMode: source.permissionMode } : {}),
        };
        const quote = optionalText(request['atMessageQuote']);
        const name = optionalText(request['name']) ?? forkNameOf(source.name ?? sourceId, anchor === undefined ? 'fork of' : 'thread of');
        const finalModel = model ?? source.model;
        const finalMode = permissionMode ?? source.permissionMode;
        const session = start(
          {
            input: {},
            dto: {
              cwd: source.cwd,
              state: 'idle',
              forkedFrom: sourceId,
              ...(anchor === undefined ? {} : { forkedAtMessage: anchor }),
              ...(quote === undefined ? {} : { forkedAtQuote: quote }),
              ...(finalModel === undefined ? {} : { model: finalModel }),
              ...(finalMode === undefined ? {} : { permissionMode: finalMode }),
            },
          },
          name,
        );
        return withDelay({ body: { ok: true, session, inherited } });
      },
    },
  };
}

const DECISION_IDS = {
  web: '00000000-0000-4000-8000-000000000110',
  terminal: '00000000-0000-4000-8000-000000000111',
  webRefused: '00000000-0000-4000-8000-000000000112',
  terminalRefused: '00000000-0000-4000-8000-000000000113',
};

const DECISION_FIELDS = ['decision', 'message'];
const HC_DECISION_FIELDS = ['decision', 'promptId'];

/** The dialog of a session in a herdr-core terminal that waits for a permission. */
const HC_PROMPT = {
  promptId: 'prompt-1',
  terminal: 't21',
  tool: 'Bash',
  header: 'Bash command',
  description: 'Clean the build folders',
  body: 'rm -rf build dist .cache',
  notice: '',
  question: 'Do you want to proceed?',
  options: [
    { number: 1, label: 'Yes' },
    { number: 2, label: 'No' },
  ],
  statusMessage: 'approve Bash: rm -rf build dist .cache',
};

const pendingRequests = (): OwnedPermissionDto[] => [
  { requestId: 'req-1', toolName: 'Bash', description: 'Remove the build folder', input: { command: 'rm -rf build' }, receivedAt: Date.now() - 2 * MINUTE },
  { requestId: 'req-2', toolName: 'Write', description: 'Write the migration', input: { file_path: 'src/billing/migration.ts', content: '// migration' }, receivedAt: Date.now() - MINUTE },
];

/**
 * The permission cards: the decisions on the requests of a Web session (POST /owned/:id/permissions/:requestId) and on the dialog of a session in a herdr-core terminal
 * (POST /sessions/:id/hc-permission), answered as the daemon and hc would and CHANGING what waits: an answered request leaves the list (the row counts one less and is idle
 * again after the last), an answered dialog is gone (the terminal works again), an answer to a request or dialog that is gone is refused. The two "refused" rows answer every
 * decision with a refusal. Mock: nothing is typed anywhere.
 */
function decisionWritesScenario(): { routes: Record<string, ScenarioHandler> } {
  const store = ownedStore();
  const waiting = new Map<string, OwnedPermissionDto[]>();
  const waitingState = { input: { state: 'needs-you', status: 'waiting', ownedState: 'requires_action' } satisfies Partial<RowInput>, dto: { state: 'requires_action', pendingPermissions: 2 } satisfies Partial<OwnedSessionDto> };
  const addWeb = (id: string, name: string): void => {
    store.place(id, waitingState, name);
    store.patchRow(id, { pendingPermissions: 2 });
    waiting.set(id, pendingRequests());
  };
  const hc = new Map<string, HcPermissionOk>();
  const addTerminal = (id: string, name: string): void => {
    store.rows.push(row({ id, name, state: 'needs-you', status: 'waiting', minutesAgo: 1, reason: 'permission prompt' }));
    store.entries[id] = [userPrompt(1, `u-${id}-1`, 'Clean the build folders'), assistantText(2, `u-${id}-2`, 'I need to run a shell command.')];
    hc.set(id, { ok: true, sessionId: id, state: 'prompt', prompt: HC_PROMPT });
  };
  addWeb(DECISION_IDS.web, 'Decision: Web (allow, deny)');
  addTerminal(DECISION_IDS.terminal, 'Decision: terminal (allow, deny)');
  addWeb(DECISION_IDS.webRefused, 'Decision: Web refused');
  addTerminal(DECISION_IDS.terminalRefused, 'Decision: terminal refused');
  const refusedWeb = new Set([DECISION_IDS.webRefused]);
  const refusedTerminal = new Set([DECISION_IDS.terminalRefused]);
  const settleWeb = (id: string): void => {
    const left = waiting.get(id)?.length ?? 0;
    store.patchRow(id, { pendingPermissions: left, ...(left === 0 ? { ownedState: 'idle' as const, state: 'idle' as const, status: 'idle' } : {}) });
    const dto = store.dtoOf(id);
    if (dto !== undefined) {
      dto.pendingPermissions = left;
      dto.state = left === 0 ? 'idle' : 'requires_action';
    }
  };
  return {
    routes: {
      ...routesOf({ rows: store.rows, entries: store.entries, owned: store.owned }),
      [`GET ${BASE}/owned/:id/permissions`]: ({ params }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        return { body: { ok: true, sessionId: id, permissions: waiting.get(id) ?? [] } satisfies OwnedPermissionsOk };
      },
      [`GET ${BASE}/sessions/:id/hc-permission`]: ({ params }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        return { body: hc.get(id) ?? { ok: false, error: { code: 'no-terminal', message: 'This session was not started in a herdr-core terminal', hint: 'Start it with hc.' } } };
      },
      [`POST ${BASE}/owned/:id/permissions/:requestId`]: ({ params, body }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const requestId = params['requestId'] ?? '';
        const extra = unknownFields(body, DECISION_FIELDS);
        if (extra.length > 0) {
          return withDelay(unknownBody(extra, DECISION_FIELDS));
        }
        const request = fieldsOf(body);
        const decision = request['decision'];
        if (decision !== 'allow' && decision !== 'deny') {
          return withDelay(refusal(400, 'invalid-decision', `decision ${JSON.stringify(decision)} is not valid`, 'use "allow" or "deny"'));
        }
        if (decision === 'allow' && request['message'] !== undefined) {
          return withDelay(refusal(400, 'invalid-field', 'message is only used with "deny"', 'remove message, or use {"decision":"deny","message":"..."}'));
        }
        const pending = waiting.get(id);
        if (pending === undefined) {
          return withDelay(unknownSession(id));
        }
        if (refusedWeb.has(id)) {
          return withDelay(daemonRefused());
        }
        const at = pending.findIndex((candidate) => candidate.requestId === requestId);
        if (at === -1) {
          return withDelay(refusal(404, 'unknown-permission-request', `The session ${id} has no pending request ${requestId}`, 'It was answered already (another page, the end of the session): the list is read again.'));
        }
        pending.splice(at, 1);
        settleWeb(id);
        return withDelay({ body: { ok: true, sessionId: id, requestId, decision } satisfies OwnedDecisionOk });
      },
      [`POST ${BASE}/sessions/:id/hc-permission`]: ({ params, body }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const extra = unknownFields(body, HC_DECISION_FIELDS);
        if (extra.length > 0) {
          return withDelay(unknownBody(extra, HC_DECISION_FIELDS));
        }
        const request = fieldsOf(body);
        const decision = request['decision'];
        if (decision !== 'allow' && decision !== 'deny') {
          return withDelay(refusal(400, 'invalid-decision', `'decision' must be "allow" (once) or "deny", got ${JSON.stringify(decision)}`, "'Always allow' is never offered through the terminal: choose it in the terminal itself if you want it."));
        }
        const state = hc.get(id);
        if (state === undefined) {
          return withDelay(unknownSession(id));
        }
        if (refusedTerminal.has(id)) {
          return withDelay(refusal(409, 'terminal-gone', 'The herdr-core terminal t21 is gone: nothing was typed', 'Refresh the session list.'));
        }
        if (state.state !== 'prompt') {
          return withDelay(refusal(409, 'already-answered', 'The dialog was answered already: nothing was typed', 'Refresh the session list.'));
        }
        if (request['promptId'] !== state.prompt.promptId) {
          return withDelay(refusal(409, 'prompt-changed', 'The dialog changed since you read it: nothing was typed', 'Read the new dialog, then decide again.'));
        }
        hc.set(id, { ok: true, sessionId: id, state: 'none', terminal: state.prompt.terminal, status: 'working' });
        store.patchRow(id, { state: 'working', status: 'busy', reason: '' });
        const done: HcPermissionDecisionOk = { ok: true, sessionId: id, decision, promptId: state.prompt.promptId, terminal: state.prompt.terminal, keys: decision === 'allow' ? ['enter'] : ['esc'], tool: 'Bash', effect: 'closed', note: '', statusAfter: 'working' };
        return withDelay({ body: done });
      },
    },
  };
}

const ASK_ID = '00000000-0000-4000-8000-000000000114';

/** The AskUserQuestion request of a Web session: two questions, one multi-select, options with and without a description, one long label. */
const askRequest = (): OwnedPermissionDto => ({
  requestId: 'req-ask',
  toolName: 'AskUserQuestion',
  input: {
    questions: [
      {
        header: 'Database',
        question: 'Which database should the billing service use for the new invoices table?',
        multiSelect: false,
        options: [
          { label: 'PostgreSQL', description: 'Already used by the orders service, so the team knows it and the backups exist.' },
          { label: 'SQLite', description: 'No server to run, but one writer at a time.' },
          { label: 'Keep the current store, and migrate only when the table passes one million rows or the reporting queries need joins' },
        ],
      },
      {
        header: 'Checks',
        question: 'Which checks should run before the merge?',
        multiSelect: true,
        options: [
          { label: 'Unit tests', description: 'About 2 minutes.' },
          { label: 'Lint', description: '' },
        ],
      },
    ],
  },
  receivedAt: Date.now() - MINUTE,
});

/** The permission form of AskUserQuestion held on screen: the questions as text, the limit of this page said, the raw input behind one link. Allow and Deny answer a mock ok. */
function askQuestionScenario(): { routes: Record<string, ScenarioHandler> } {
  const store = ownedStore();
  store.place(ASK_ID, { input: { state: 'needs-you', status: 'waiting', ownedState: 'requires_action' } satisfies Partial<RowInput>, dto: { state: 'requires_action', pendingPermissions: 1 } satisfies Partial<OwnedSessionDto> }, 'Question: AskUserQuestion');
  store.patchRow(ASK_ID, { pendingPermissions: 1 });
  return {
    routes: {
      ...routesOf({ rows: store.rows, entries: store.entries, owned: store.owned }),
      [`GET ${BASE}/owned/:id/permissions`]: ({ params }: ScenarioRequest) => ({ body: { ok: true, sessionId: params['id'] ?? '', permissions: [askRequest()] } satisfies OwnedPermissionsOk }),
      [`POST ${BASE}/owned/:id/permissions/:requestId`]: ({ params, body }: ScenarioRequest) => withDelay({ body: { ok: true, sessionId: params['id'] ?? '', requestId: params['requestId'] ?? '', decision: fieldsOf(body)['decision'] === 'deny' ? 'deny' : 'allow' } satisfies OwnedDecisionOk }),
    },
  };
}

const SWITCH_IDS = {
  free: '00000000-0000-4000-8000-000000000120',
  busy: '00000000-0000-4000-8000-000000000121',
  refused: '00000000-0000-4000-8000-000000000122',
};
const SWITCH_FIELDS = ['target', 'force'];

/**
 * The hand-over (POST /owned/:id/switch): a Web session moves to a herdr-core terminal and back, the row and the daemon record both say where it runs. "Switch: free" moves at
 * once; "Switch: busy (asks first)" is refused with its reasons (and the code the page asks the user to confirm on) until the request carries `force`; "Switch: refused" refuses
 * every hand-over. Mock: nothing is stopped or started.
 */
function switchWritesScenario(): { routes: Record<string, ScenarioHandler> } {
  const store = ownedStore();
  const freeState = { input: { readiness: { state: 'free', reasons: [] } } satisfies Partial<RowInput>, dto: { state: 'idle' } satisfies Partial<OwnedSessionDto> };
  store.place(SWITCH_IDS.free, freeState, 'Switch: free');
  store.place(SWITCH_IDS.busy, { input: { state: 'working', status: 'busy', ownedState: 'running', readiness: { state: 'busy', reasons: REASONS.slice(0, 2) } }, dto: { state: 'running' } }, 'Switch: busy (asks first)');
  store.place(SWITCH_IDS.refused, freeState, 'Switch: refused');
  return {
    routes: {
      ...routesOf({ rows: store.rows, entries: store.entries, owned: store.owned }),
      [`POST ${BASE}/owned/:id/switch`]: ({ params, body }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const extra = unknownFields(body, SWITCH_FIELDS);
        if (extra.length > 0) {
          return withDelay(unknownBody(extra, SWITCH_FIELDS));
        }
        const request = fieldsOf(body);
        const target = request['target'];
        if (target === undefined) {
          return withDelay(refusal(400, 'invalid-field', 'target is required', 'send {"target":"hc"} or {"target":"stream-json"}'));
        }
        if (target !== 'stream-json' && target !== 'hc') {
          return withDelay(refusal(400, 'invalid-switch-target', `the target ${JSON.stringify(target)} is not valid`, "use 'stream-json' (Web) or 'hc' (a herdr-core terminal)"));
        }
        const force = request['force'];
        if (force !== undefined && typeof force !== 'boolean') {
          return withDelay(refusal(400, 'invalid-field', 'force must be true or false', 'send force: true only after the user confirmed what is running, or leave it out'));
        }
        const found = store.dtoOf(id);
        const current = store.rowOf(id);
        if (found === undefined || current === undefined) {
          return withDelay(unknownSession(id));
        }
        if (id === SWITCH_IDS.refused) {
          return withDelay(daemonRefused());
        }
        if (found.hostKind === target) {
          return withDelay(refusal(409, 'switch-same-host', `The session already runs on ${target === 'hc' ? 'a herdr-core terminal' : 'the Web host'}`, 'Reload the page: the list is out of date.'));
        }
        const readiness = current.adoptReadiness;
        if (readiness.state !== 'free' && force !== true) {
          return withDelay(refusal(409, 'switch-not-ready', `The session is not free: ${readiness.reasons.join('; ')}`, 'Send force: true after the user confirmed these reasons.'));
        }
        const from = found.hostKind;
        const session = store.place(id, { input: { host: target, readiness: { state: 'free', reasons: [] } }, dto: { hostKind: target, state: 'idle', ...(target === 'hc' ? { hcAddress: 't7' } : {}) } });
        return withDelay({ body: { ok: true, session, from, to: target, forced: force === true, readiness, notes: [] } satisfies OwnedSwitchOk });
      },
    },
  };
}

/** The log answer that never comes in a useful time: the state "still loading" held on the screen. */
const HELD_LOG_MS = 3_600_000;

// The marks of the messages you sent on the scrollbar of the log: one session per state, all from the real log route.
function myMessagesScenario(): { routes: Record<string, ScenarioHandler> } {
  const now = Date.now();
  const rows = [
    row({ id: MY_MESSAGES_IDS.many, name: `My messages: ${MANY_COUNT} sent`, state: 'idle', status: 'idle', minutesAgo: 1 }),
    row({ id: MY_MESSAGES_IDS.older, name: 'My messages: older not loaded', state: 'idle', status: 'idle', minutesAgo: 2 }),
    row({ id: MY_MESSAGES_IDS.empty, name: 'My messages: none sent', state: 'idle', status: 'idle', minutesAgo: 3 }),
    row({ id: MY_MESSAGES_IDS.loading, name: 'My messages: log loading', state: 'idle', status: 'idle', minutesAgo: 4 }),
    row({ id: MY_MESSAGES_IDS.broken, name: 'My messages: log unreadable', state: 'idle', status: 'idle', minutesAgo: 5 }),
    row({ id: MY_MESSAGES_IDS.kinds, name: 'Marks: every kind', state: 'idle', status: 'idle', minutesAgo: 6 }),
  ];
  const base = routesOf({ rows, entries: {} });
  const unreadable = { ok: false, error: { code: 'transcript-unreadable', message: 'The transcript cannot be read: permission denied', hint: 'Check the file and its permissions, then use Retry.' } };
  return {
    routes: {
      ...base,
      [`GET ${BASE}/sessions/:id/log`]: ({ params, query }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const after = query.get('after') !== null;
        if (id === MY_MESSAGES_IDS.loading) {
          return { delayMs: HELD_LOG_MS, body: logBody(id, []) };
        }
        if (id === MY_MESSAGES_IDS.broken) {
          return { status: 500, body: unreadable };
        }
        if (id === MY_MESSAGES_IDS.kinds) {
          return { body: logBody(id, after ? [] : kindsEntries(now)) };
        }
        if (id === MY_MESSAGES_IDS.empty) {
          return { body: logBody(id, after ? [] : emptyEntries(now)) };
        }
        if (id === MY_MESSAGES_IDS.older) {
          // The tail holds 3 messages and an older cursor; the page behind the cursor holds 6 more.
          const older = query.get('before') !== null;
          return { body: { ...logBody(id, after ? [] : older ? olderPage(now) : olderTail(now)), olderCursor: after || older ? null : 'older-1' } };
        }
        return { body: logBody(id, after ? [] : manyEntries(now)) };
      },
    },
  };
}

// The images of user messages (AGENT-62): one message with 3 images (readable, gone from the transcript, too large) and a queued message with two. The mock route answers each by its position, with a delay so the loading box can be seen.
function logImagesScenario(): { routes: Record<string, ScenarioHandler> } {
  const routes = routesOf({ rows: [row({ id: IMAGES_ID, name: 'Log images', state: 'idle', status: 'idle', minutesAgo: 1 })], entries: { [IMAGES_ID]: imagesEntries() } });
  return { routes: { ...routes, [`GET ${BASE}/sessions/:id/log/image`]: imagesHandler } };
}

// The agents of the other machines (AGENT-87): one local agent in the list, the peers under it ("Other machines", collapsed: open it). Every state is held by a mock route.
const REMOTE_LOCAL_ID = '00000000-0000-4000-8000-0000000000a7';
function remoteScenario(variant: RemoteVariant): { routes: Record<string, ScenarioHandler> } {
  const routes = routesOf({ rows: [row({ id: REMOTE_LOCAL_ID, name: 'local-shop', state: 'idle', status: 'idle', minutesAgo: 2 })], entries: {} });
  return { routes: { ...routes, ...remoteHandlers(variant) } };
}

// One compaction by hand (/compact) and one automatic: each is ONE row, the lines it replaces open on a click.
function compactionScenario(): { routes: Record<string, ScenarioHandler> } {
  return { routes: routesOf({ rows: [row({ id: COMPACTION_ID, name: 'Compactions', state: 'idle', status: 'idle', minutesAgo: 1 })], entries: { [COMPACTION_ID]: compactionEntries(Date.now()) } }) };
}

// "Resume a past session" (AGENT-18): one local agent in the list, the dialog (footer button "Resume a past session") over the mock GET /sessions/older of the state.
const OLDER_LOCAL_ID = '00000000-0000-4000-8000-0000000000b1';
function olderScenario(variant: OlderVariant): { routes: Record<string, ScenarioHandler> } {
  const routes = routesOf({ rows: [row({ id: OLDER_LOCAL_ID, name: 'local-shop', state: 'idle', status: 'idle', minutesAgo: 2 })], entries: {}, ...(variant === 'daemon-down' ? { ownedError: OLDER_DAEMON_DOWN } : {}) });
  return { routes: { ...routes, ...olderHandlers(variant) } };
}

const OLDER_SCENARIOS: { id: string; label: string; hint: string; variant: OlderVariant }[] = [
  { id: 'older-loading', variant: 'loading', label: 'Resume a past session: the read never answers (loading state held)', hint: 'Click "Resume a past session" under the list: the dialog shows the spinner "Reading the transcripts of the last 14 days..." and stays on it until you reload the page.' },
  { id: 'older-error', variant: 'error', label: 'Resume a past session: the read fails (Retry)', hint: 'Click "Resume a past session": after a moment the dialog shows a red banner with the failure and the fix, and a Retry button. Retry fails again the same way (the mock never recovers).' },
  { id: 'older-projects-missing', variant: 'projects-missing', label: 'Resume a past session: the Claude Code projects folder is missing', hint: 'Click "Resume a past session": the red banner names the folder that cannot be read and says to check that Claude Code ran on this machine or to set AGENT_MANAGER_PROJECTS_DIR.' },
  { id: 'older-empty', variant: 'empty', label: 'Resume a past session: no past session in the window', hint: 'Click "Resume a past session": "No past session in the last 14 days" with the advice to try a longer window. The days control (7, 14, 30) reads again; the mock answers empty for every window.' },
  { id: 'older-long', variant: 'long', label: 'Resume a past session: 200 rows (scrolling list, search)', hint: 'Click "Resume a past session": 200 rows in a scrolling list (some with no title, no first message, no model). Type "billing" in the search: the list narrows and the counter reads "N of 200".' },
  { id: 'older-cwd-missing', variant: 'cwd-missing', label: 'Resume a past session: rows that cannot be resumed (folder missing, no folder, unreadable)', hint: 'Click "Resume a past session": the first row has the chip "folder missing" and its Resume is off (hover for the reason); the next two have no folder or cannot be read (Resume off, with a reason); the last one can be resumed.' },
  { id: 'older-daemon-down', variant: 'daemon-down', label: 'Resume a past session: the daemon is down (rows listed, Resume off)', hint: 'Click "Resume a past session": a warning says the daemon is not running with the "Start the daemon" button; the rows are listed and every Resume is off (hover: the reason).' },
  { id: 'older-truncated', variant: 'truncated', label: 'Resume a past session: 200 of 340 shown', hint: 'Click "Resume a past session": under the search a line says "Showing 200 of 340: the oldest are not listed, and the search only looks at these 200".' },
  { id: 'older-registry-unreadable', variant: 'registry-unreadable', label: 'Resume a past session: the session registry cannot be read', hint: 'Click "Resume a past session": two warnings above the rows say the registry cannot be read (a running session may be listed) and that 2 project folders could not be listed; Resume stays on.' },
];

export default defineScenarios([
  ...OLDER_SCENARIOS.map(({ id, label, hint, variant }) => ({ id, label, hint, pages: PAGES, create: () => olderScenario(variant) })),
  {
    id: 'remote-asleep',
    label: 'Other machines: a peer asleep (rows kept, Wake that never answers), one online',
    hint: 'Open "Other machines" under the list. mac-m2 shows the chip "unreachable (asleep or offline)" with its last two agents kept as "mac-m2/shop" and "mac-m2/api" (their folder says "(last answer)"), the cause and the fix in plain words (use the Wake button, or start it by hand), and a Wake button: nothing wakes until you click it; the click answers after a moment that the machine did not answer. thinkcentre is online. Closed, the section carries the chip "1 machine needs attention".',
    pages: PAGES,
    create: () => remoteScenario('asleep'),
  },
  {
    id: 'remote-stale',
    label: 'Other machines: a list that is not fresh (last answer 9 min ago)',
    hint: 'Open "Other machines": the chip says "no answer in time, last answer 9 min ago" and the closed section says "1 machine needs attention", the agents of that machine are still listed (marked "(last answer)"), and the fix is written under the name. The same two agents are rows of the Tree, faded, with a warning clock chip and the line "mac-m2 did not answer the last check: last known state" (Groups and Inbox views too). Select "mac-m2/shop": the detail says the machine did not answer the last check and when its last answer was (9 min ago).',
    pages: PAGES,
    create: () => remoteScenario('stale'),
  },
  {
    id: 'remote-in-lists',
    label: 'Other machines in the lists: Tree, Groups and Inbox rows next to the local one (one machine online, one stale)',
    hint: 'The list holds "local-shop" and the agents of two machines as "thinkcentre/shop" (needs you: permission prompt), "thinkcentre/api" (working), "thinkcentre/docs" (done) and "mac-m2/billing". Each remote row has a plug chip (hover: "Agent of thinkcentre, read-only here"); its "..." button is grey and says why; in the selection mode its box is grey and says why. The Tree puts a remote agent under a folder that names its machine. "mac-m2/billing" is faded with a clock chip: mac-m2 did not answer the last check, its state is the last known one. Switch the view to Groups (?mode=groups): "thinkcentre/shop" is in Needs you. Switch to Inbox (?mode=inbox): the Needs you tab counts it. The Custom view does not list the agents of other machines.',
    pages: PAGES,
    create: () => remoteScenario('in-lists'),
  },
  {
    id: 'remote-selected',
    label: 'Other machines: a remote agent opened (read-only detail, reply box, no log)',
    hint: 'Click "thinkcentre/shop" (or "mac-m2/billing", the stale one). The right pane is read-only and built from the last list answer: name, state chip, machine chip, folder, state with what it waits for, how long, whether it runs, "Last answer" (N min ago), a note saying nothing is read from its transcript, a grey "Open the log" button with its reason on hover, and the text reply box (a text with [fail] fails, [flaky] fails once, any other is sent). No pin, flag, group, stop or hand over exists there; pressing P pins nothing; opening a done agent ("thinkcentre/docs") marks nothing seen, here or on that machine. The address is ?session=thinkcentre:<id>: reload it and it asks the machines first, then opens.',
    pages: PAGES,
    create: () => remoteScenario('in-lists'),
  },
  {
    id: 'remote-inbox-needs-you',
    label: 'Other machines: a remote agent that needs you, in the Inbox',
    hint: 'Open the Inbox view (?mode=inbox): the tab "Needs you" has the count 1 and lists "thinkcentre/shop" with its reason "permission prompt", next to nothing local (the local agent is idle, so it is under All). Click it: the read-only detail opens; reply from its box. The agent does not leave the tab when you open it: only that machine can change its state.',
    pages: PAGES,
    create: () => remoteScenario('in-lists'),
  },
  {
    id: 'remote-not-allowed',
    label: 'Other machines: a peer that does not allow the commands yet (Ask for access)',
    hint: 'Open "Other machines": mac-m2 says "not allowed yet" with what to do. Open "Access request" for the two commands to copy, in order. "Ask for access" answers that the request was sent and its owner must approve; the chip stays "not allowed yet" because nobody approved. The real route is PIN-gated and the shell asks the PIN; this mock answers without asking, so the PIN dialog is NOT shown here.',
    pages: PAGES,
    create: () => remoteScenario('not-allowed'),
  },
  {
    id: 'remote-send-fail',
    label: 'Other machines: a message that fails, then Retry with the same id',
    hint: 'Open "Other machines", click "thinkcentre/shop" (the row is highlighted like a selected local row) and type a message. A text containing [fail] always fails (the peer is unreachable: the cause and the fix are written, the text stays, "Retry send" appears and fails again). A text containing [flaky] fails once, then Retry goes through and says "Already sent to thinkcentre" (the same message id: nothing is sent twice). Any other text is sent: "Sent to thinkcentre ... not confirmed from here". Editing the text after a failure makes a new message.',
    pages: PAGES,
    create: () => remoteScenario('send-fail'),
  },
  {
    id: 'remote-other-states',
    label: 'Other machines: checking, old version, error, an ended remote agent',
    hint: 'Open "Other machines": checking-box says "checking" (never ends: the first call is on its way), old-box "old version" with the update command, broken-box an error with the peer\'s own message, thinkcentre lists one ended agent, "thinkcentre/api" (state Ended).',
    pages: PAGES,
    create: () => remoteScenario('other-states'),
  },
  {
    id: 'remote-unconfigured',
    label: 'Other machines: no remote-peers.json',
    hint: 'The section is titled "Other machines: none configured"; open it for the file to create and its content.',
    pages: PAGES,
    create: () => remoteScenario('unconfigured'),
  },
  {
    id: 'compaction',
    label: 'Compaction: one row for the whole /compact, and for an automatic one',
    hint: 'Select "Compactions". Between your messages and the agent replies, each compaction is ONE quiet row "Compaction" with "manual, 135k to 18k tokens, 48 s" (then "auto, 469k to 25k tokens, 1 m 4 s"): no separate "Command caveat", "Command /compact", "Command output" nor "Compaction summary" row, and the summary is never a "You" message. Click the row: the lines it replaces appear folded (the summary has a first-line preview and opens to the whole text; the command output opens to the PreCompact hook line). The SessionStart:compact hook line shows too once the Hooks filter is on.',
    pages: PAGES,
    create: compactionScenario,
  },
  {
    id: 'log-images',
    label: 'Images in the log: thumbnails, the enlarged view, an image that cannot be shown',
    hint: 'Select "Log images". The message "the three screenshots of the failing page" shows three boxes that fill in one by one (loading), then ONE thumbnail (64x64, cropped) and two lines under it: "Image 2 of 3 is not shown: ..." (the transcript no longer holds it, with the recorded source path) and "Image 3 of 3 is not shown: ..." (too large, with what to do). Click the thumbnail: the image opens in a centred modal with its source path; Escape, the close button or a click outside close it and the focus goes back to the thumbnail. The queued message "You (queued)" has two thumbnails: open one, then go to the other with the arrow buttons or the Left and Right keys ("1 / 2"). "this one never finishes loading" keeps its grey loading box (the answer never comes). The bytes are a mock gradient; the real route is covered by the tests.',
    pages: PAGES,
    create: logImagesScenario,
  },
  {
    id: 'my-messages',
    label: 'Log scrollbar marks: your messages, replies, errors, compactions, merging, settings',
    hint: 'Select "My messages: 45 sent": 45 of your messages sit among a /compact command, a peer message, a task notification, a sub-agent prompt and a message sent from the page, none of which is marked; the last 30 get a mark and the strip says the older ones are not marked. Thin ticks over the scrollbar of the log, one per message, a band for the part on screen; hover a tick: a card next to it says "Sent" with the time and "Your message" with its first lines (cut with an ellipsis); click scrolls the log, the scrollbar still drags between ticks, F2 and Shift+F2 in the log step message by message. The message numbered 12 is a long multi-line one (cut in the card). "Marks: every kind": a log with your messages, agent replies, failed calls, a failed hook (the Hooks filter hides it by default) and two compactions, then a burst of eight entries within the same second. Out of the box only your messages (theme accent) and errors (red) are marked; open the filter button of the header, section "Scrollbar marks": switch on Agent replies (purple) and Compactions (yellow), pick another colour (the ticks and the tooltip dots follow at once), Reset marks goes back. Marks closer than 6 px are one: hover the merged mark of the burst, the card says how many marks it holds and a count per kind, its colour is the one of the most important kind (error first). "older not loaded": 3 messages loaded, the strip says older entries are not loaded. "none sent": a small icon in the top right corner of the log says there is no message yet. "log loading": the same corner says it is loading and keeps saying it (the log never answers). "log unreadable": the corner shows the error with what to do.',
    pages: PAGES,
    create: myMessagesScenario,
  },
  {
    id: 'queued-messages',
    label: 'Messages typed while the agent is busy (waiting, read mid-turn, started)',
    hint: 'Select "Queued messages": the log shows three "You, queued" rows, each with a trailing word: "also keep the tests green" says "read mid-turn", "then update the docs" says "started", "and rename the helper" says "waiting" (orange hourglass, normal tone; the other two are muted). No separate remove or dequeue line is drawn. The task notification keeps its plain "Queue enqueue (task-notification)" row.',
    pages: PAGES,
    create: queuedMessagesScenario,
  },
  {
    id: 'collapsed-rail',
    label: 'Collapsed right rail: 265 sub-agents, 3 recent blocks, 2 active bypasses',
    hint: 'Select "Collapsed rail". The right rail of the detail is slim when the window is narrower than 1500 px (or after you click its collapse button; that choice is saved in the browser, so click "Show the sub-agents panel" to undo it). Read it top to bottom: robot with 265 (hover: "265 sub-agents"), the warning shield with 3 (hover: "Blocked 3 times in the last 30 min" with the categories; click: opens the Permissions tab), the shield with 2 (hover: "Permissions: 2 active bypasses"; click: opens the Permissions tab). All three are an icon with a plain number below it.',
    pages: PAGES,
    create: collapsedRailScenario,
  },
  {
    id: 'background-tasks',
    label: 'Background tasks not seen finished (Bash in background, Monitor)',
    hint: 'Select "Background tasks", open the right rail (Sub-agents tab): the section "Background tasks (3)" under "This session has no sub-agents." lists Bash, Monitor and a Bash with no start time; hover a row for "Not seen finished: no completion notice was found in the transcript; the task may still run or its notice was not written". The wording never says running. Collapse the rail (or narrow the window under 1500 px): the hourglass with 3 below it (hover: "3 background tasks not seen finished"; click: opens the panel). "Background: older not checked": the section shows the warning note that older tasks could not be checked. "Background: unreadable": the rail shows the alert "Background tasks could not be read: ..." with the hint, never an empty list.',
    pages: PAGES,
    create: backgroundScenario,
  },
  {
    id: 'owned-actions',
    label: 'Owned session actions held in flight (hand over, resume, stop, interrupt)',
    hint: 'Each action request never answers, so the state stays until you reload the page. Select the row, click the header button, then see: the banner above the composer, Send disabled (hover it for the reason), the field still typable (your draft is kept), except during a resume (see its row). "Action: hand over": click the hand-over icon (Hand over to Terminal, no dialog): banner "Handing over to Terminal ...". "Action: resume" (ended): click Resume: banner "Resuming the session ...", the field is disabled until the resume is done (placeholder "Resuming: you can type again when it is done"), and the composer no longer says "If the header above offers Resume". With the field typable (the other rows), press Enter: "Sending is paused: ..." appears under it until the action ends. "Action: stop": click Stop, then "Stop the session" in the dialog: banner "Stopping the session ...". "Action: interrupt" (a turn is running): click Interrupt (the square icon): banner "Interrupting the running turn ...". Reload the page to leave the state.',
    pages: PAGES,
    create: ownedActionsScenario,
  },
  {
    id: 'owned-writes',
    label: 'Owned session writes that change the state (stop, resume, interrupt, forget, permission mode) and refusals',
    hint: 'Each write answers after about 0.8 s and changes the data, so the page shows the result at its next read. "Write: live (stop, mode)": change the permission mode (the select shows the new one), then Stop and confirm: the row becomes ended and offers Resume. "Write: running (interrupt)": Interrupt: the turn ends and the button goes away. "Write: ended (resume, forget)": Resume brings it back live; on an ended row Forget removes it from the list. "Write: ended, old process may still run (resume asks)": Resume anyway asks first; the request then carries the acknowledgement (without it the daemon refuses). "Refused: live" and "Refused: ended": every write fails; read the text under the buttons or inside the dialog (message and hint), the page also shows it as a notification. Reload the page to start again.',
    pages: PAGES,
    create: ownedWritesScenario,
  },
  {
    id: 'bypass-writes',
    label: 'Permissions tab writes (add and revoke a bypass) and a refused PIN',
    hint: 'Select "Bypass: writes", open the Permissions tab: one bypass (rm, 30 min). "Add bypass" (choose kill or rm, a duration, a reason) puts a new row in the list; Revoke on a row (confirm) removes it and says it was revoked. "Bypass: refused": Add and Revoke both fail with "The PIN was entered more than 10 minutes ago ...": in the dialog for Add, above the list for Revoke (the page also shows it as a notification). Reload the page to start again. A reason containing [hold] holds the Add bypass request for an hour: the dialog stays on its busy state (only the button shows loading).',
    pages: PAGES,
    create: bypassWritesScenario,
  },
  {
    id: 'batch-writes',
    label: 'Batch writes (send a message, add and remove bypasses) over five sessions with different answers',
    hint: 'Select the five "Batch: ..." rows (checkbox of each row) and use the batch bar. "Send a message": every recipient gets its own line: alpha "sent", beta "queued", gamma "refused" (with the reason), delta "failed" (with the reason); the Retry button sends again only the refused and failed ones, and the delivered messages show in the reply status of alpha and beta. "Add a bypass" (pick kill or rm, a reason): alpha and beta are granted (open their Permissions tab to see the new bypass), gamma is refused, delta fails; pressing the button again with the same form grants nothing twice. "Remove bypasses": tick the bypasses; alpha and beta are revoked, gamma is refused, delta fails. Include "Batch: epsilon (PIN expired)" in any of the three: the whole batch fails with "The PIN was entered more than 10 minutes ago ..." and the dialog keeps its form. Include "Batch: zeta (module restarted)": every try is refused as if the module had restarted under the open page (the token is stale for good); the dialog says in plain words that the page lost its link with agent-manager, and a banner at the top of the page offers Reload (no route or header name anywhere). Reload the page to start again. A reason containing [hold] holds the Add bypass request for an hour: the dialog stays on its busy state (only the button shows loading).',
    pages: PAGES,
    create: batchWritesScenario,
  },
  {
    id: 'batch-slow-rules',
    label: 'Batch Add bypass over six folders whose rules are slow to read (progress "3 of 6 folders")',
    hint: 'Select the six "Slow rules: ..." rows (checkbox of each row), then "Add bypass" in the batch bar: the dialog says "Reading the categories from the plugin: 3 of 6 folders..." and keeps saying it (the last three folders never answer, mock held one hour); the categories read so far are listed in the field and the Add bypass button stays off with its reason. Reload the page to start again.',
    pages: PAGES,
    create: batchSlowRulesScenario,
  },
  {
    id: 'batch-bypass-link',
    label: 'Batch Add bypass as a link (?bypass=...): reopened with its choices, and a link to a session that no longer exists',
    hint: `Select two "Link: ..." rows and press "Add bypass": the address gets ?bypass=<short ids>, then your choices (&bcat=kill&bdur=30m). Reload or paste it elsewhere: the dialog reopens with the same sessions, categories and duration (the reason is never kept). Back closes it, Forward reopens it, Cancel removes the parameters. Stale link: open ?bypass=${LINK_IDS[0]}.deadbeef&bcat=rm&bdur=4h: the dialog lists 1 session and says "1 session of the link does not exist any more (deadbeef)". Only unknown ids: ?bypass=deadbeef opens a dialog for 0 sessions with the same warning and the button off. A category that the rules do not offer (&bcat=ssh) is said as dropped.`,
    pages: PAGES,
    create: batchBypassLinkScenario,
  },
  {
    id: 'list-writes',
    label: 'List writes: pin, seen, flag and unread marks, custom groups (create, rename, collapse, reorder, move, delete)',
    hint: 'Switch to the Custom mode. Pin a row (header or "..." menu): it moves to Pinned, unpin puts it back. Open "List: done (not seen)": after a moment it counts as seen and goes back to idle. Flag a row or mark it unread: the mark shows on the row. Create a group from the list (a group called "Full" is refused as a full list), rename it, collapse it, drag it above another group, drag rows into it and before one of its members, delete it: its rows become ungrouped. Every change shows at once and stays after the next poll (the mock changes the data it serves). "List: refused (every write fails)": pin, flag, drag it into a group: the change is taken back and the banner says "Could not ...: The state file ... cannot be written (EACCES). Check the permissions of that folder, then retry." Reload the page to start again.',
    pages: PAGES,
    create: listWritesScenario,
  },
  {
    id: 'launch-writes',
    label: 'Launch, fork and thread (New session, Fork, Thread dialogs) and their refusals',
    hint: 'Open "New session" (toolbar): type a folder and Start: the new Web session appears in the list and is selected after about 0.8 s. The folder /work/refused is refused: the dialog shows the daemon text and its fix and stays open. Select "Launch: source (fork, thread)", click Fork: the dialog is filled with "fork of ..." and Fork adds a session; hover a message of the log, click the thread icon, Start thread: a "thread of ..." session is added (a fourth live thread of the same source is refused with the cap, a message the transcript does not hold is refused). "Launch: refused source (every fork fails)": Fork fails with the daemon text and the dialog stays open. The answers are mocks: nothing is started.',
    pages: PAGES,
    create: launchWritesScenario,
  },
  {
    id: 'decision-writes',
    label: 'Permission cards: allow and deny (Web session and herdr-core terminal) and refusals',
    hint: 'Select "Decision: Web (allow, deny)": two requests wait (the first in full, the other behind it). Allow once or Deny (with a reason): the request leaves the card and the next one shows; after the second one the card says the answer and the row is idle again. "Decision: terminal (allow, deny)": the card shows the dialog of the terminal; Allow once or Deny answers it (enter or esc typed) and the row works again. The two "refused" rows fail every decision: the card shows "The ... request was not allowed" with the daemon text and its fix, and the request stays. The answers are mocks: nothing is typed anywhere.',
    pages: PAGES,
    create: decisionWritesScenario,
  },
  {
    id: 'ask-user-question',
    label: 'Permission form of AskUserQuestion: the questions as text',
    hint: 'Select "Question: AskUserQuestion": the card says the agent asks a question and lists each question with its header, its options and their descriptions, then says that this page cannot send the answer. "Show the raw input" opens the JSON, folded to 3 lines behind one "Show all". Allow and Deny answer a mock ok.',
    pages: PAGES,
    create: askQuestionScenario,
  },
  {
    id: 'switch-writes',
    label: 'Hand-over Web <-> terminal (free, busy that asks first, refused)',
    hint: 'Select "Switch: free" and click the hand-over icon of the header: it moves to a Terminal session at once (the icon and the badge change; click again to go back). "Switch: busy (asks first)": the dialog lists the reasons; "Hand over anyway" moves it. "Switch: refused": the hand-over fails with the daemon text and its fix under the buttons. The answers are mocks: nothing is stopped or started.',
    pages: PAGES,
    create: switchWritesScenario,
  },
  {
    id: 'ended-sessions',
    label: 'Ended owned sessions (every cause) and one live row per host',
    hint: 'Select each row, read the header badge text (hover the badge for its tooltip), the banner under the header and the composer text. "Ended: daemon shutdown": muted badge exit:0, banner "The agent-manager daemon was stopped, which closed this session." "Ended: you stopped it": muted exit:0, "You stopped this session." "Ended: crashed, exit code 1": warning badge exit:1, "The claude process crashed (exit code 1)." with the stderr tail. "Ended: crashed on a signal": warning badge SIGSEGV. "Ended: killed by a signal": warning badge killed, "(signal SIGKILL)", no code. "Ended: could not start": warning badge spawn-failed. "Ended: interrupted": warning badge Interrupted, banner about the daemon ending while live, Resume. "Ended: not resumable": muted exit:0, banner ends with "It cannot be resumed from here." plus the daemon note, no Resume button. "Ended: unknown cause": warning badge oom-reaped, text shows the raw cause. Every ended row: the composer text says nothing can be sent. "Host: Web", "Host: Terminal", "Host: Background": live rows to compare the coloured host badges and their tooltips.',
    pages: PAGES,
    create: endedScenario,
  },
  {
    id: 'daemon-stale',
    label: 'The daemon runs an older version than the installed build',
    hint: 'Open the "1 notice" button of the toolbar: "Daemon runs an older version than installed", the sentence with both versions and Copy fix (agent-manager stop && agent-manager start --detach). Nothing restarts by itself.',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-000000000020';
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Stale daemon', state: 'idle', status: 'idle', minutesAgo: 2 })],
          entries: { [id]: [userPrompt(1, 'u-sd-1', 'Check the deploy'), assistantText(2, 'u-sd-2', 'The deploy is green.')] },
          daemonStaleText: 'daemon runs 2026.12.6-129, installed 2026.12.6-141: restart it to load the new version: agent-manager stop, then agent-manager start --detach (live Web sessions are closed by stop and can be resumed)',
        }),
      };
    },
  },
  {
    id: 'shortened-entries',
    label: 'Shortened entries (prompt, answer, tool call)',
    hint: 'Select "Shortened entries": a 6000-character prompt, a 5000-character answer and a Write call (input of about 5000 characters, output of 3000) are cut by the log; open the Write call, click "Shortened: show the full ..." on each, then "Show less".',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-000000000006';
      const set = shortenedSet();
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Shortened entries', state: 'idle', status: 'idle', minutesAgo: 2 })],
          entries: { [id]: set.cut },
          wholeEntries: { [id]: set.whole },
        }),
      };
    },
  },
  {
    id: 'shortened-entries-failing',
    label: 'Shortened entries, first fetch fails',
    hint: 'Select "Shortened failing": the same entries, but the first click on each "Shortened: show the full ..." fails with the server message and hint; click again to load it.',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-000000000007';
      const set = shortenedSet();
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Shortened failing', state: 'idle', status: 'idle', minutesAgo: 2 })],
          entries: { [id]: set.cut },
          wholeEntries: { [id]: set.whole },
          failFirstEntryRequest: true,
        }),
      };
    },
  },
  {
    id: 'code-blocks',
    label: 'Code blocks in a message and in a tool call',
    hint: 'Select "Code blocks": an agent message holds a fenced code block and inline code, and a Bash call (open it) has an input and an output box. Each code block is one surface level deeper than the region around it (bg-surface-deeper).',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-000000000015';
      const fence = '`'.repeat(3);
      const text = `Run \`npm test\` first, then the build:\n\n${fence}ts\nexport function add(a: number, b: number): number {\n  return a + b;\n}\n${fence}\n\nThat is all.`;
      const output = 'PASS src/add.test.ts\nTests: 3 passed';
      const call: LogToolCallEntry = {
        key: 'call:toolu_bash_1',
        offset: 300,
        timestamp: Date.now() - 17 * MINUTE,
        kind: 'tool-call',
        id: 'toolu_bash_1',
        name: 'Bash',
        inputSummary: 'npm test',
        input: { command: 'npm test', description: 'Run the tests' },
        inputTruncated: false,
        status: 'ok',
        startedAt: Date.now() - 17 * MINUTE,
        finishedAt: Date.now() - 17 * MINUTE + 800,
        durationMs: 800,
        resultPreview: output,
        resultPreviewTruncated: false,
        resultBytes: output.length,
        resultOffset: 400,
      };
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Code blocks', state: 'idle', status: 'idle', minutesAgo: 2 })],
          entries: { [id]: [userPrompt(1, 'u-code-1', 'Show me the code.'), assistantText(2, 'u-code-2', text), call] },
        }),
      };
    },
  },
  {
    id: 'thread-long-quote',
    label: 'Thread dialog with a long quote',
    hint: 'Select "Long quote", hover the long message in the log, open the thread button: the quote is cut at 3 lines behind "Show full".',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-000000000001';
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Long quote', state: 'idle', status: 'idle', minutesAgo: 3 })],
          entries: { [id]: [userPrompt(1, 'u-long-1', LONG_QUOTE), assistantText(2, 'u-long-2', 'I will list the risks first, then go through the plan step by step.')] },
        }),
      };
    },
  },
  // The Thread dialog is a link (?session=<id>&thread=<message uuid>): one scenario per state the address can reach (daemon up, daemon down; a message the log does not hold needs no data, only a wrong uuid in the address).
  {
    id: 'thread-link',
    label: 'Thread dialog from an address (daemon up)',
    hint: `Select "Thread link", hover a message and click its thread button: the dialog opens and the address gets &thread=<message id>. Reload: the dialog opens again. Cancel: the parameter goes. Stale link: open ?session=${THREAD_LINK_ID}&thread=unknown-message: a line says the message is not in the log, with Close.`,
    pages: PAGES,
    create: () => ({
      routes: routesOf({
        rows: [row({ id: THREAD_LINK_ID, name: 'Thread link', state: 'idle', status: 'idle', minutesAgo: 3 })],
        entries: { [THREAD_LINK_ID]: [userPrompt(1, THREAD_LINK_MESSAGE, 'Review the migration plan'), assistantText(2, 'u-thread-link-2', 'I will list the risks first.')] },
      }),
    }),
  },
  {
    id: 'thread-link-daemon-down',
    label: 'Thread dialog from an address (daemon down)',
    hint: `Open ?session=${THREAD_LINK_ID}&thread=${THREAD_LINK_MESSAGE}: the dialog shows ONE line "The daemon is not running" with its Start the daemon button, Start thread stays off.`,
    pages: PAGES,
    create: () => ({
      routes: routesOf({
        rows: [row({ id: THREAD_LINK_ID, name: 'Thread link', state: 'idle', status: 'idle', minutesAgo: 3 })],
        entries: { [THREAD_LINK_ID]: [userPrompt(1, THREAD_LINK_MESSAGE, 'Review the migration plan'), assistantText(2, 'u-thread-link-2', 'I will list the risks first.')] },
        ownedError: { code: 'daemon-not-running', message: 'The agent-manager daemon is not running', hint: 'Start it with the button.' },
      }),
    }),
  },
  {
    id: 'last-turn-error',
    label: 'Web session whose last turn ended in an error',
    hint: 'Select "Refused model": a notice row under the header shows the daemon error text (MOCK text, the real shape was never read) and the model hint; Dismiss hides it.',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-000000000009';
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Refused model', state: 'idle', status: 'idle', minutesAgo: 1, owned: true, host: 'stream-json', ownedState: 'idle' })],
          entries: { [id]: [userPrompt(1, 'u-err-1', 'Hello')] },
          owned: [{ ...ownedDto(id), name: 'Refused model', state: 'idle', lastResult: { subtype: 'success', isError: true, text: 'MOCK: the model claude-sonnet-5-5 was refused', at: Date.now() } }],
        }),
      };
    },
  },
  {
    id: 'hand-over-reasons',
    label: 'Hand-over with 7 reasons',
    hint: 'Select "Billing migration" and click the Hand over to Terminal icon in the header: the dialog lists 3 reasons and "Show 4 more".',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-000000000002';
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Billing migration', state: 'working', status: 'busy', minutesAgo: 1, owned: true, host: 'stream-json', ownedState: 'running', readiness: { state: 'busy', reasons: REASONS } })],
          entries: { [id]: [userPrompt(1, 'u-hand-1', 'Review the migration plan'), assistantText(2, 'u-hand-2', 'Working on it.')] },
          owned: [ownedDto(id)],
        }),
      };
    },
  },
  {
    id: 'hc-permission-large',
    label: 'Terminal permission with a long command',
    hint: 'Select "Needs permission": the card above the reply box shows a 7-line command folded to 3 lines behind "Show all (7 lines, N characters)".',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-000000000003';
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Needs permission', state: 'needs-you', status: 'waiting', minutesAgo: 1, reason: 'permission prompt' })],
          entries: { [id]: [userPrompt(1, 'u-hc-1', 'Clean the build folders and rebuild'), assistantText(2, 'u-hc-2', 'I need to run a few shell commands.')] },
          hcPermissions: {
            [id]: {
              ok: true,
              sessionId: id,
              state: 'prompt',
              prompt: {
                promptId: 'prompt-1',
                terminal: 't21',
                tool: 'Bash',
                header: 'Bash command',
                description: 'Clean the build folders and rebuild',
                body: BASH_BODY,
                notice: '',
                question: 'Do you want to proceed?',
                options: [
                  { number: 1, label: 'Yes' },
                  { number: 2, label: 'No' },
                ],
                statusMessage: '',
              },
            },
          },
        }),
      };
    },
  },
  {
    id: 'hc-permission-unsupported-screen',
    label: 'Terminal permission refused, with the screen tail',
    hint: 'Select "Refused dialog": the banner says the terminal t21 cannot be answered from this page; "Show more" opens "What the terminal shows" with the last lines of the refused screen.',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-0000000000b1';
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Refused dialog', state: 'needs-you', status: 'waiting', minutesAgo: 1, reason: 'permission prompt' })],
          entries: { [id]: [userPrompt(1, 'u-rf-1', 'Edit the settings'), assistantText(2, 'u-rf-2', 'Waiting for a decision.')] },
          hcPermissions: {
            [id]: {
              ok: true,
              sessionId: id,
              state: 'unsupported',
              terminal: 't21',
              code: 'dialog-not-recognized',
              reason: 'the terminal t21 cannot be answered from this page: no permission dialog is displayed (hc says: approve Edit)',
              fix: 'answer it in its terminal',
              screenTail: [
                ' Edit file',
                ' settings.json',
                ' > 1. Yes',
                '   2. Yes, allow all edits during this session',
                '   3. No',
                ' Esc to cancel',
              ],
            },
          },
        }),
      };
    },
  },
  {
    id: 'dialog-open-note',
    label: 'A dialog open in the terminal (registry says so)',
    hint: 'Select "Dialog open": the registry says waiting for "dialog open", and no permission card exists. The reply box shows a warning that a message may go to the dialog and that it is answered in the terminal. Nothing can be dismissed from the page.',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-0000000000b3';
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Dialog open', state: 'needs-you', status: 'waiting', minutesAgo: 80, reason: 'dialog open' })],
          entries: { [id]: [userPrompt(1, 'u-do-1', '/resume'), assistantText(2, 'u-do-2', 'That command is not available here.')] },
        }),
      };
    },
  },
  {
    id: 'hc-permission-unsupported-long-screen',
    label: 'Terminal permission refused, with a long and tall screen tail',
    hint: 'Select "Long screen": the screen block holds 15 lines, one of 160 characters. It must wrap and scroll inside the banner, never push the reply box out.',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-0000000000b2';
      const longLine = ` command: ${'curl --fail --silent --show-error https://example.invalid/releases/latest/download/archive.tar.gz '.repeat(2)}`.slice(0, 160);
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Long screen', state: 'needs-you', status: 'waiting', minutesAgo: 1, reason: 'permission prompt' })],
          entries: { [id]: [userPrompt(1, 'u-ls-1', 'Download the archive'), assistantText(2, 'u-ls-2', 'Waiting for a decision.')] },
          hcPermissions: {
            [id]: {
              ok: true,
              sessionId: id,
              state: 'unsupported',
              terminal: 't22',
              code: 'dialog-too-long',
              reason: 'the terminal t22 cannot be answered from this page: the dialog is longer than the screen (hc says: approve Bash)',
              fix: 'answer it in its terminal',
              screenTail: [' Bash command', longLine, ...Array.from({ length: 11 }, (_, index) => `   line ${index + 1} of the command output`), ' > 1. Yes', ' Esc to cancel'],
            },
          },
        }),
      };
    },
  },
  {
    id: 'stacked-banners',
    label: 'Two messages stacked above the reply box',
    hint: 'Select "Stacked": the composer block (transport unavailable) and the terminal permission refusal (unsupported dialog) fold into one banner with "and 1 more" and "Show all 2".',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-000000000004';
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Stacked', state: 'needs-you', status: 'waiting', minutesAgo: 1, reason: 'permission prompt' })],
          entries: { [id]: [userPrompt(1, 'u-st-1', 'Check the deploy'), assistantText(2, 'u-st-2', 'Waiting for a decision.')] },
          replyStatuses: {
            [id]: replyStatus(id, [
              transport({
                available: false,
                reason: 'The socket file of the session is missing and the plugin that creates it is not loaded in this Claude Code run, so replies cannot be delivered by the direct transport',
                fix: 'Start the session with the agent-manager plugin enabled, or select another transport in the transport picker, then reload.',
              }),
            ]),
          },
          hcPermissions: {
            [id]: {
              ok: true,
              sessionId: id,
              state: 'unsupported',
              terminal: 't21',
              code: 'dialog-too-long',
              reason: 'The terminal shows a dialog that is longer than this page shows whole, so it is not answered from here',
              fix: 'Answer it in the terminal t21.',
              screenTail: [],
            },
          },
        }),
      };
    },
  },
  {
    id: 'single-long-banner',
    label: 'One long message above the reply box',
    hint: 'Select "Single": one composer block with a long text; the banner shows its first clause behind "Show more" (the FoldedBanner itself is only drawn without a stack, which no page does).',
    pages: PAGES,
    create: () => {
      const id = '00000000-0000-4000-8000-000000000005';
      return {
        routes: routesOf({
          rows: [row({ id, name: 'Single', state: 'idle', status: 'idle', minutesAgo: 2 })],
          entries: { [id]: [userPrompt(1, 'u-si-1', 'Check the deploy'), assistantText(2, 'u-si-2', 'The deploy is green.')] },
          replyStatuses: {
            [id]: replyStatus(id, [
              transport({
                available: false,
                reason: 'The socket file of the session is missing and the plugin that creates it is not loaded in this Claude Code run, so replies cannot be delivered by the direct transport',
                fix: 'Start the session with the agent-manager plugin enabled, or select another transport in the transport picker, then reload.',
              }),
            ]),
          },
        }),
      };
    },
  },
  {
    id: 'adopt-hc',
    label: 'Adopt: external session in an hc terminal',
    hint: 'Select "Adopt hc", click the Adopt into Web icon in the header: the session runs in the herdr-core terminal t21 and is free, so one click adopts it (the answer is a mock).',
    pages: PAGES,
    create: () =>
      adoptScenario({
        id: ADOPT_HC_ID,
        name: 'Adopt hc',
        from: 'hc',
        check: { id: ADOPT_HC_ID, state: 'hc', pid: 4321, terminal: 't21', cwd: '/work/shop', model: 'claude-sonnet-5-5', permissionMode: 'default', message: 'The session runs in the herdr-core terminal t21.' },
      }),
  },
  {
    id: 'adopt-other-terminal',
    label: 'Adopt: process in another terminal (kill offered)',
    hint: 'Select "Adopt other", click Adopt into Web: the dialog says to exit the process and waits; the danger section offers "Stop this process and adopt" once the short id (00000000) or the pid (5150) is typed.',
    pages: PAGES,
    create: () =>
      adoptScenario({
        id: ADOPT_OTHER_ID,
        name: 'Adopt other',
        from: 'other-terminal',
        check: {
          id: ADOPT_OTHER_ID,
          state: 'other-terminal',
          pid: 5150,
          hcReason: 'no herdr-core terminal holds this pid',
          kill: { available: true, processName: 'claude', startedAt: '2026-12-05 09:41:12', confirmWith: ['00000000', '5150'] },
          cwd: '/work/shop',
          model: 'claude-sonnet-5-5',
          permissionMode: 'default',
          message: 'The session runs in a terminal agent-manager does not own.',
        },
      }),
  },
  {
    id: 'adopt-other-terminal-proof-failed',
    label: 'Adopt: process in another terminal (identity proof failed)',
    hint: 'Select "Adopt proof failed", click Adopt into Web: the danger section is replaced by a warning that says the pid was reused; only exiting the process by hand is possible.',
    pages: PAGES,
    create: () =>
      adoptScenario({
        id: ADOPT_REFUSED_PROOF_ID,
        name: 'Adopt proof failed',
        from: 'other-terminal',
        check: {
          id: ADOPT_REFUSED_PROOF_ID,
          state: 'other-terminal',
          pid: 5150,
          kill: {
            available: false,
            reason: 'the pid 5150 is now Docker Desktop (Docker Desktop.exe), not a claude program: the pid was reused, so the process that ran this session is gone and nothing is ended',
            confirmWith: [],
          },
          cwd: '/work/shop',
          message: 'The session runs in a terminal agent-manager does not own.',
        },
      }),
  },
  {
    id: 'adopt-bg',
    label: 'Adopt: background session of the supervisor (claude stop)',
    hint: 'Select "Adopt bg", click Adopt into Web: the session is the bg job 1fda03b0; the dialog says the adoption runs claude stop 1fda03b0 and keeps the finished job in claude agents (the answer is a mock, nothing is stopped).',
    pages: PAGES,
    create: () =>
      adoptScenario({
        id: ADOPT_BG_ID,
        name: 'Adopt bg',
        from: 'bg',
        check: { id: ADOPT_BG_ID, state: 'bg', bg: { jobId: '1fda03b0' }, pid: 20396, cwd: '/work/shop', model: 'haiku', permissionMode: 'default', message: 'The session is the background session 1fda03b0 of the Claude Code supervisor.' },
      }),
  },
  {
    id: 'adopt-bg-unlisted',
    label: 'Adopt: background session the supervisor does not list',
    hint: 'Select "Adopt bg unlisted", click Adopt into Web: the dialog refuses ("This background session cannot be stopped from here") with the reason and what to do; no confirm button, no pid kill.',
    pages: PAGES,
    create: () =>
      adoptScenario({
        id: ADOPT_BG_UNLISTED_ID,
        name: 'Adopt bg unlisted',
        from: 'bg',
        check: { id: ADOPT_BG_UNLISTED_ID, state: 'bg', bg: { reason: 'claude agents does not list a live job for it' }, pid: 20396, cwd: '/work/shop', message: 'The session is a background session but its job is not known.' },
      }),
  },
  {
    id: 'adopt-no-conversation',
    label: 'Adopt: ended session without a conversation',
    hint: 'Select "Adopt ended", click Adopt into Web: the dialog refuses ("This session cannot be adopted") with the reason and the fix; no confirm button.',
    pages: PAGES,
    create: () =>
      adoptScenario({
        id: ADOPT_ENDED_ID,
        name: 'Adopt ended',
        from: 'ended',
        check: {
          id: ADOPT_ENDED_ID,
          state: 'ended',
          message: 'The process of this session has ended.',
          blocked: {
            code: 'adopt-no-conversation',
            reason: 'The transcript of this session holds no message yet, so there is no conversation to resume.',
            fix: 'Start a new session in the folder instead (New session), or send a first message in the terminal before the process ends.',
          },
        },
      }),
  },
  {
    id: 'send-status',
    label: 'Send a message: delivery state of the YOU row',
    hint: 'Select "Send status", type a message in the composer and send. The YOU row shows plain words, no icon, and must not change size between states. A message without a tag: "sending", "sent", then about 7 s later its transcript copy with "delivered". Tags in the text hold a state: "[slow]" stays on "sending" (the POST never answers; after 2 minutes it becomes "unconfirmed"), "[fail]" shows "failed" (the POST is refused: the Retry and Dismiss actions appear), "[hold]" stays on "sent" then becomes "unconfirmed" after 2 minutes (never echoed). Priority: the lightning icon beside Send arms Interrupt now for one message (off by default), then send.',
    pages: PAGES,
    create: () => sendStatusScenario(),
  },
  {
    id: 'transport-switch',
    label: 'Transport popover: Use here flips the selected transport',
    hint: 'Select "Transport switch", open the transport control in the composer: two rows (socket, hc). "Use here" on hc selects it in the next status, "Follow the default" goes back. Only the selected transport is probed while the popover is closed (the other row reads Checking...).',
    pages: PAGES,
    create: () => transportSwitchScenario(),
  },
  {
    id: 'daemon-start',
    label: 'Daemon down: the Start the daemon button and its failure',
    hint: 'Open "New session" (toolbar): the warning banner says the daemon is not running and offers "Start the daemon", no terminal instruction. Click it: it loads for about 1.5 s, then the red banner shows the reason (cli-bundle.json missing), the fix (agent-manager cli register) and the manual command with a copy button. The button can be pressed again and fails again (the mock never starts a daemon). Select the ended row "Daemon down": its header line has the same button.',
    pages: PAGES,
    create: () => daemonStartScenario(DAEMON_START_FAILS),
  },
  {
    id: 'guardrails-daemon-down',
    label: 'Guardrails page: daemon down, commands hidden, absolute paths',
    hint: 'Open /guardrails: a line under the title says the daemon is not running with a "Start the daemon" button (no command to type); click it: loading 1.5 s, then the red banner (cli-bundle.json missing) with the manual command and a copy button. "Recent denials": 40 rows, ONE sentence above the table says the commands are hidden (the cells say "hidden"). "Project rules" and the note: absolute paths (plugin file, rules file under the project name). A failing start leaves the page as is; reload to retry.',
    pages: ['/guardrails'],
    create: () => ({ routes: { ...routesOf({ rows: [], entries: {} }), ...guardrailsDaemonRoutes(false) } }),
  },
  {
    id: 'guardrails-daemon-start-ok',
    label: 'Guardrails page: daemon down, the start succeeds',
    hint: 'Open /guardrails, click "Start the daemon": after 1.5 s "The daemon started (pid 4242)", and at the next poll (within 5 s) the daemon line goes away and the "Scanned" section says the daemon was asked.',
    pages: ['/guardrails'],
    create: () => ({ routes: { ...routesOf({ rows: [], entries: {} }), ...guardrailsDaemonRoutes(true) } }),
  },
  {
    id: 'daemon-start-loading',
    label: 'Daemon down: the start never answers (loading state held)',
    hint: 'Open "New session", click "Start the daemon": the button stays in its loading state with "Starting the daemon, this can take a few seconds..." until you reload the page.',
    pages: PAGES,
    create: () => daemonStartScenario(DAEMON_START_HELD),
  },
  {
    id: 'daemon-start-ok',
    label: 'Daemon down: the start succeeds',
    hint: 'Open "New session", click "Start the daemon": after about 1.5 s the button is disabled and the text says "The daemon started (pid 4242). This page updates within 5 seconds." The mock daemon is up from then on: at the next poll (within 5 s) the "daemon not running" banners go away and the ended row "Daemon down" offers Resume.',
    pages: PAGES,
    create: () => daemonStartScenario(DAEMON_START_OK, true),
  },
  {
    id: 'page-loading',
    label: 'Page loading: the sessions source never answers (loading state held)',
    hint: 'Open the Agents page: the area under the shell header shows the spinner "Reading the Claude Code sessions..." and stays on it (the first read of the page never answers) until you reload the page. The workspace and the list appear only after an answer.',
    pages: PAGES,
    create: () => ({
      routes: {
        ...routesOf({ rows: [], entries: {} }),
        // The page sources load together: holding the sessions read holds the first answer of the page.
        [`GET ${BASE}/sessions`]: () => ({ delayMs: HELD_ACTION_MS, body: sessionsBody([]) }),
      },
    }),
  },
  {
    id: 'row-end-columns',
    label: 'Row end columns: ages from <1m to 99d, groups folded with every state or none',
    hint: 'Select "Row end columns" (Tree mode; open "Open group" to see its rows). Rows: the ages (<1m, 44m, 16h, 18h, 99d) are right aligned in one fixed column, so the marks on their left, the "..." button and the state light never move when the age changes. Folded groups: Focus (unseen dot), Regular (needs you), Secondary (running), Meta (empty, so no state): the settings icon is at the SAME x on all four and the state sits at its right, in a slot that stays empty for Meta; both columns are where the "..." and state columns of the rows are.',
    pages: PAGES,
    create: () => {
      const idOf = (prefix: string, n: number): string => `00000000-0000-4000-8000-${prefix}${String(n).padStart(11, '0')}`;
      const groupNames = ['Focus', 'Regular', 'Secondary', 'Meta', 'Open group'];
      const customGroups: CustomGroupDto[] = groupNames.map((name, order) => ({ id: idOf('f', order + 1), name, color: null, collapsed: order < 4, order, sort: 'manual', bodyColor: null }));
      // One row per age; the first three fill the folded groups (one state each; Meta is empty, so no state), the others are in the open group.
      const specs: { name: string; state: SessionRowDto['state']; status: SessionRowDto['status']; minutesAgo: number; group: number }[] = [
        { name: 'Unseen dot', state: 'done', status: 'idle', minutesAgo: 2, group: 0 },
        { name: 'Needs you', state: 'needs-you', status: 'waiting', minutesAgo: 1000, group: 1 },
        { name: 'Running', state: 'working', status: 'busy', minutesAgo: 4, group: 2 },
        { name: 'Under a minute', state: 'working', status: 'busy', minutesAgo: 0, group: 4 },
        { name: 'Minutes', state: 'idle', status: 'idle', minutesAgo: 44, group: 4 },
        { name: 'Sixteen hours', state: 'idle', status: 'idle', minutesAgo: 16 * 60, group: 4 },
        { name: 'Eighteen hours', state: 'needs-you', status: 'waiting', minutesAgo: 18 * 60, group: 4 },
        { name: 'Ninety-nine days', state: 'idle', status: 'idle', minutesAgo: 99 * 24 * 60, group: 4 },
      ];
      const rows = specs.map((spec, index) => ({
        ...row({ id: idOf('e', index + 1), name: spec.name, state: spec.state, status: spec.status, minutesAgo: spec.minutesAgo }),
        customGroupId: customGroups[spec.group]?.id ?? null,
        customGroupOrder: index,
      }));
      const routes = routesOf({ rows, entries: {} });
      return { routes: { ...routes, [`GET ${BASE}/sessions`]: () => ({ body: { ...sessionsBody(rows), customGroups } }) } };
    },
  },
  {
    id: 'liveness-unproved',
    label: 'Liveness not proved (start time could not be compared)',
    hint: 'Select "Liveness unproved": the detail header shows the warning chip "Not proved running"; hover or focus it for what is known and the reason (no procStart in the registry file).',
    pages: PAGES,
    create: () => ({
      routes: routesOf({
        rows: [row({ id: LIVENESS_UNKNOWN_ID, name: 'Liveness unproved', state: 'idle', status: 'idle', minutesAgo: 2, liveness: { check: 'unknown', detail: 'the registry file has no procStart: nothing proves that the pid is still the process that wrote it' } })],
        entries: { [LIVENESS_UNKNOWN_ID]: [userPrompt(1, `u-${LIVENESS_UNKNOWN_ID}-1`, 'Review the migration plan'), assistantText(2, `u-${LIVENESS_UNKNOWN_ID}-2`, 'I will list the risks first.')] },
      }),
    }),
  },
]);
