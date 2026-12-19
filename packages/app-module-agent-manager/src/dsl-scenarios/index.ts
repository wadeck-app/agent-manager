import { defineScenarios } from '@wadeck-app/app-core-sdk/scenarios';
import type { ScenarioHandler } from '@wadeck-app/app-core-sdk/scenarios';
import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import type {
  AdoptCheckDto,
  ApiError,
  ApiFailure,
  BackgroundTasksOk,
  HcPermissionOk,
  LogEntry,
  LogOk,
  LogToolCallEntry,
  OwnedAdoptOk,
  OwnedExitDto,
  OwnedListOk,
  EntryOk,
  OwnedSessionDto,
  ReplyStatusOk,
  SessionRowDto,
  SessionsOk,
  SubagentDto,
  TransportStatusDto,
} from '../commons/api.js';
import { markMessage } from '../commons/errorMarks.js';
import type { CliGrantDto, GrantAddedDto, GrantDto, GrantModeDto, GrantRevokedDto, GuardrailBlocksDto, GuardrailsOverviewDto, RuleCategoryDto, SessionGrantsDto, SessionRulesDto } from '../commons/guardrails.js';

/*
 * Mock backends of the Agents page for states that fixtures cannot reach: the folded texts behind "Show full", "Show N more", "Show all (N lines, M characters)" and
 * "Show all N" / "Show more", and the adoption of an external session (#71: hc terminal, another terminal with the kill offered, another terminal whose identity proof failed, an ended session that cannot be adopted). Every scenario lists one session to select (the others only fill the list). Nothing here is real: a write answers a plain ok.
 */

const BASE = '/api/modules/agent-manager';
const MINUTE = 60_000;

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

function row(input: RowInput): SessionRowDto {
  const owned = input.owned === true;
  return {
    sessionId: input.id,
    displayName: input.name,
    folder: 'shop',
    cwd: '/work/shop',
    pid: 4000 + input.id.length,
    harness: 'Claude Code 2.1.330',
    harnessVariant: 'success',
    version: '2.1.330',
    status: input.status,
    alive: input.alive !== false,
    ...(input.liveness === undefined ? {} : { livenessCheck: input.liveness.check, ...(input.liveness.detail === undefined ? {} : { livenessDetail: input.liveness.detail }) }),
    statusUpdatedAt: Date.now() - input.minutesAgo * MINUTE,
    state: input.state,
    pinned: false,
    pinOrder: -1,
    customGroupId: null,
    customGroupOrder: -1,
    flagged: false,
    unread: false,
    seen: true,
    reason: input.reason ?? '',
    lastActivity: 'Review the migration plan',
    activityNote: '',
    subagentCount: 0,
    launchedBy: owned ? 'agent-manager' : 'discovered',
    ...(owned ? { ownedId: input.id } : {}),
    host: owned ? (input.host ?? 'stream-json') : null,
    ...(owned ? { ownedState: input.ownedState ?? 'idle' } : {}),
    pendingPermissions: 0,
    adoptReadiness: input.readiness ?? noReadiness(),
    model: { id: 'claude-sonnet-5-5', displayName: 'Sonnet 5.5', known: true },
    ...(input.guardrailBlocks === undefined ? {} : { guardrailBlocks: input.guardrailBlocks }),
  };
}

function sessionsBody(rows: SessionRowDto[], daemonStaleText = '', ownedError: ApiError | null = null): SessionsOk {
  return {
    ok: true,
    show: 'alive',
    generatedAt: new Date().toISOString(),
    sessions: rows,
    customGroups: [],
    userStateError: '',
    unreadable: [],
    unreadableText: '',
    hiddenDead: 0,
    emptyText: '',
    ownedError,
    ownedErrorText: ownedError === null ? '' : `${ownedError.message}. ${ownedError.hint}`,
    ownedDown: null,
    ownedDownText: '',
    ownedStateErrorText: '',
    daemonStaleText,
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

function ownedDto(id: string): OwnedSessionDto {
  return {
    id,
    hostKind: 'stream-json',
    cwd: '/work/shop',
    model: 'claude-sonnet-5-5',
    permissionMode: 'default',
    name: 'Billing migration',
    claudeVersion: '2.1.330',
    startedAt: Date.now() - 30 * MINUTE,
    status: 'live',
    state: 'running',
    resumable: false,
    pendingPermissions: 0,
    messages: [],
  };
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
  return { ok: true, generatedAt: new Date().toISOString(), killSwitch: { active: false, path: '', errorText: '' }, projects: [], sourcesText: [], grants: [], sessions: [], configs: [], problems: [], hiddenEntries: 0, rulesNote: '', formatVersion: 1 };
}

function routesOf(data: ScenarioData): Record<string, ScenarioHandler> {
  const none = (): { body: { ok: true } } => ({ body: { ok: true } });
  const failedOnce = new Set<string>();
  const table: Record<string, ScenarioHandler> = {
    [`GET ${BASE}/csrf`]: () => ({ body: { ok: true, header: 'X-Agent-Manager-Csrf', token: 'mock-token' } }),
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
      [`POST ${BASE}/owned/:id/adopt`]: () => ({ delayMs: 500, ...adopted() }),
      [`POST ${BASE}/owned/:id/adopt-kill`]: () => ({ delayMs: 500, ...adopted() }),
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
        const request = body as { text?: string; messageId?: string; priority?: string };
        const text = request.text ?? '';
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
 * shows as selected (null follows the default, socket). As the real route: without `probe=all` only the selected transport is probed (the other reads
 * "Checking..."), with it every transport is. Mock: nothing is stored anywhere.
 */
function transportSwitchScenario(): { routes: Record<string, ScenarioHandler> } {
  const id = TRANSPORT_SWITCH_ID;
  let override: string | null = null;
  const base = routesOf({
    rows: [row({ id, name: 'Transport switch', state: 'idle', status: 'idle', minutesAgo: 1, owned: true, host: 'stream-json', ownedState: 'idle' })],
    entries: { [id]: [userPrompt(1, `u-${id}-1`, 'Review the migration plan'), assistantText(2, `u-${id}-2`, 'I will list the risks first.')] },
    owned: [{ ...ownedDto(id), name: 'Transport switch' }],
  });
  return {
    routes: {
      ...base,
      [`GET ${BASE}/sessions/:id/reply/status`]: ({ query }: ScenarioRequest) => {
        const selectedId = override ?? 'socket';
        const probeAll = query.get('probe') === 'all';
        const hc = transport({ transportId: 'hc', description: 'herdr-core terminal (typed)', kind: 'typed', deliveredAs: 'typed', deliveredAsText: 'typed prompt (as the user)', reason: 'The terminal t21 answers', isDefault: false });
        const transports = [transport({}), hc].map((entry) => ({
          ...entry,
          selected: entry.transportId === selectedId,
          sessionOverride: override !== null && entry.transportId === override,
          probed: probeAll || entry.transportId === selectedId,
        }));
        return { body: { ...replyStatus(id, transports), selectedTransportId: selectedId, selectedFrom: override === null ? 'default' : 'session', sessionOverrideTransportId: override } };
      },
      [`PUT ${BASE}/sessions/:id/reply/transport`]: ({ body }: ScenarioRequest) => {
        override = (body as { transportId?: string | null } | undefined)?.transportId ?? null;
        return { body: { ok: true, sessionId: id, selectedTransportId: override ?? 'socket', sessionOverrideTransportId: override, defaultTransportId: 'socket' } };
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

/**
 * A refusal as the shell fetcher gives it to a page action: the nested error of the route (`error`), and the top-level "message. hint" the fetcher throws
 * (`forShellFetcher` of backend/routeKit.ts; a code the page acts on is marked in front of it).
 */
function refusal(status: number, code: string, message: string, hint: string): { status: number; body: { ok: false; error: { code: string; message: string; hint: string }; message: string } } {
  return { status, body: { ok: false, error: { code, message, hint }, message: markMessage(code, `${message}. ${hint}`) } };
}

/**
 * The body fields of a page action that the route does not know, once the echo of the URL placeholder is dropped (a page action sends `{ id }` in the body next to
 * `{id}` of its URL; the route drops it, `echoedParams` in routeKit.ts). Empty when the body is fine, so the mock refuses a payload the real route would refuse.
 */
function unknownFields(body: unknown, echoed: string, known: readonly string[]): string[] {
  if (typeof body !== 'object' || body === null) {
    return [];
  }
  return Object.keys(body).filter((key) => key !== echoed && !known.includes(key));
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
        const extra = unknownFields(body, 'id', []);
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
        const extra = unknownFields(body, 'id', []);
        const refuse = extra.length > 0 ? unknownBody(extra, []) : gate(id, true);
        if (refuse !== undefined) {
          return withDelay(refuse);
        }
        return withDelay({ body: { ok: true, session: place(id, writesEnded()) } });
      },
      [`POST ${BASE}/owned/:id/resume`]: ({ params, body }: ScenarioRequest) => {
        const id = params['id'] ?? '';
        const extra = unknownFields(body, 'id', ['acknowledgeLeftover']);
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
        const extra = unknownFields(body, 'id', []);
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
        const extra = unknownFields(body, 'id', ['mode']);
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

const BYPASS_RULES: RuleCategoryDto[] = [
  { name: 'kill', decision: 'ask', source: 'default', bypassable: true, hardcoded: false },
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
        const extra = unknownFields(body, 'id', ['sessionId']);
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
        const known = ['category', 'mode', 'rationale'];
        const extra = unknownFields(body, 'sessionId', known);
        if (extra.length > 0) {
          return withDelay(unknownBody(extra, known));
        }
        if (sessionId === BYPASS_IDS.refused) {
          return withDelay(pinExpired());
        }
        const { category, mode, rationale } = (body ?? {}) as { category?: unknown; mode?: unknown; rationale?: unknown };
        if (typeof category !== 'string' || !BYPASS_RULES.some((rule) => rule.name === category && rule.bypassable)) {
          return withDelay(refusal(400, 'bad-category', `'${String(category)}' is not a category a bypass can lift`, `Use one of: ${BYPASS_RULES.filter((rule) => rule.bypassable).map((rule) => rule.name).join(', ')}.`));
        }
        if (typeof mode !== 'string' || !(mode in GRANT_MS)) {
          return withDelay(refusal(400, 'bad-mode', `'${String(mode)}' is not a duration`, `Use one of: ${Object.keys(GRANT_MS).join(', ')}.`));
        }
        const grant: StoredGrant = { ...grantOf(category, mode as GrantModeDto, typeof rationale === 'string' ? rationale : ''), expiresAt: Date.now() + GRANT_MS[mode as GrantModeDto] };
        store.set(sessionId, [...(store.get(sessionId) ?? []), grant]);
        const added: GrantAddedDto = { ok: true, id: grant.id, category, mode: mode as GrantModeDto, sessionId, cwd: '/work/shop', expiresAt: grant.expiresAt, origin: 'ui', auditError: '' };
        return withDelay({ body: added });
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

export default defineScenarios([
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
    hint: 'Select "Bypass: writes", open the Permissions tab: one bypass (rm, 30 min). "Add bypass" (choose kill or rm, a duration, a reason) puts a new row in the list; Revoke on a row (confirm) removes it and says it was revoked. "Bypass: refused": Add and Revoke both fail with "The PIN was entered more than 10 minutes ago ...": in the dialog for Add, above the list for Revoke (the page also shows it as a notification). Reload the page to start again.',
    pages: PAGES,
    create: bypassWritesScenario,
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
