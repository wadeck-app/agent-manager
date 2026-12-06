import type { AgentState, OwnedExitDto, OwnedHostKind, OwnedSessionDto, OwnedStateDto, SessionRowDto } from '../shared.js';
import { endedBannerText } from './exitText.js';

/** The label of a host, the same word everywhere (rows, header, dialog). */
export const HOST_LABEL: Record<OwnedHostKind, string> = { 'stream-json': 'Web', hc: 'Terminal', bg: 'Background' };

/** What the host means, for the tooltip of its badge. */
export const HOST_MEANING: Record<OwnedHostKind, string> = {
  'stream-json': 'Web: a Claude Code child process owned by the agent-manager daemon; permission requests are answered in this page.',
  hc: 'Terminal: Claude Code running in a herdr-core terminal; permission requests are answered in that terminal.',
  bg: 'Background: a claude --bg session hosted by the Claude Code supervisor, so it outlives agent-manager; answer permission prompts with claude attach.',
};

/** The tool of a row that runs OpenCode or Codex (#189), undefined for Claude Code. Such a row has no fork, hand over, permission mode, YOLO or remote approval. */
export function toolOf(session: { tool?: SessionRowDto['tool'] }): SessionRowDto['tool'] {
  return session.tool;
}

/** The display name of a tool. */
export const TOOL_LABEL: Record<NonNullable<SessionRowDto['tool']>, string> = { opencode: 'OpenCode', codex: 'Codex' };

export function isOwned(session: Pick<SessionRowDto, 'launchedBy'>): boolean {
  return session.launchedBy === 'agent-manager';
}

/** An owned session the daemon hosts itself (stream-json): the one that has permission cards, Stop, Resume and a permission mode. */
export function isWebOwned(session: Pick<SessionRowDto, 'launchedBy' | 'host'>): boolean {
  return session.launchedBy === 'agent-manager' && session.host === 'stream-json';
}

/** A background session (claude --bg): hosted by the Claude Code supervisor, observed by the daemon, no pipe to it. */
export function isBgOwned(session: Pick<SessionRowDto, 'launchedBy' | 'host'>): boolean {
  return session.launchedBy === 'agent-manager' && session.host === 'bg';
}

/** A bg session whose process the supervisor still hosts (the daemon reads idle, running or waiting from claude agents --json). */
export function isLiveBg(session: Pick<SessionRowDto, 'launchedBy' | 'host' | 'ownedState'>): boolean {
  return isBgOwned(session) && (session.ownedState === 'idle' || session.ownedState === 'running' || session.ownedState === 'requires_action' || session.ownedState === 'unobserved');
}

/** A live stream-json child: it can be interrupted and stopped, its mode changed. */
export function isLiveWeb(session: Pick<SessionRowDto, 'launchedBy' | 'host' | 'ownedState'>): boolean {
  return isWebOwned(session) && (session.ownedState === 'idle' || session.ownedState === 'running' || session.ownedState === 'requires_action');
}

/** What the daemon record adds to an ended session: how the process ended, and whether Resume can bring it back. */
export interface EndedInfo {
  exit?: OwnedExitDto | undefined;
  resumable: boolean;
}

/** The short word of an exit: the code (exit:0), else the signal of a crash, else the cause. */
function exitLabel(exit: OwnedExitDto): string {
  if (exit.code !== null) {
    return `exit:${exit.code}`;
  }
  return exit.cause === 'crashed' && exit.signal !== null ? exit.signal : exit.cause;
}

/** The chip of an exited session from its exit record: muted for a clean end or the user's own, warning otherwise. */
function exitedChip(exit: OwnedExitDto, resumable: boolean): OwnedStateChip {
  // A deliberate stop (the user's, or the daemon's shutdown) is muted whatever the code: a forced stop exits 1 on Windows, SIGTERM gives 143.
  const deliberate = exit.by === 'user' || exit.by === 'daemon-shutdown';
  const clean = deliberate || exit.code === 0 || (exit.code === null && exit.by !== 'self');
  return { label: exitLabel(exit), tone: clean ? 'muted' : 'warning', meaning: endedBannerText(exit, resumable), quiet: false };
}

export type ChipTone = 'attention' | 'working' | 'warning' | 'muted';

export interface OwnedStateChip {
  label: string;
  tone: ChipTone;
  meaning: string;
  /** True for a state the state icon of the row already says (running, ready): the list leaves it out, the header shows it. */
  quiet: boolean;
}

/**
 * The owned-state chip of a session, undefined when there is nothing to add (a discovered session, an hc terminal the daemon does not observe, a ready
 * session). A session with no registry file yet reads "Starting" until its first message creates it.
 */
export function ownedStateChip(session: Pick<SessionRowDto, 'launchedBy' | 'ownedState' | 'ownedRawState' | 'registryPending' | 'pendingPermissions'> & { host?: SessionRowDto['host']; tool?: SessionRowDto['tool'] }, ended?: EndedInfo): OwnedStateChip | undefined {
  // A terminal of another tool does not wait for a Claude registry file: its link state is said by its own chip and line.
  if (session.launchedBy !== 'agent-manager' || session.ownedState === undefined || (session.tool !== undefined && session.ownedState === 'unobserved')) {
    return undefined;
  }
  switch (session.ownedState) {
    case 'requires_action': {
      if (session.host === 'bg') {
        return { label: 'Waiting in the terminal', tone: 'attention', meaning: 'The background session waits on something only a terminal can answer (a permission prompt, a question). Open it with claude attach <id>: this page cannot answer it.', quiet: false };
      }
      const count = session.pendingPermissions;
      return { label: count > 1 ? `Waiting for permission (${count})` : 'Waiting for permission', tone: 'attention', meaning: 'The agent asks to use a tool and waits for your Allow or Deny.', quiet: false };
    }
    case 'running':
      return { label: 'Running', tone: 'working', meaning: 'The agent is working on a turn.', quiet: true };
    case 'interrupted':
      return { label: 'Interrupted', tone: 'warning', meaning: 'The daemon that ran this session ended while it was live. Resume restores the conversation; the turn that was running is not replayed.', quiet: false };
    case 'exited':
      if (ended?.exit !== undefined) {
        return exitedChip(ended.exit, ended.resumable);
      }
      return { label: 'Exited', tone: 'muted', meaning: 'The claude process of this session is not running. The conversation is kept: Resume (header) brings it back when the session can be resumed.', quiet: false };
    case 'idle':
    case 'unobserved':
      return session.registryPending === true ? { label: 'Starting...', tone: 'muted', meaning: 'The session has no registry file yet: Claude Code writes it with the first message.', quiet: false } : undefined;
    case 'unknown':
      break;
  }
  // 'unknown' is a state of a newer daemon, and a value outside the contract is one this page does not know either: shown with its raw text, never guessed, never thrown
  // (a render that throws blanks the whole page).
  return { label: `unknown: ${session.ownedRawState ?? String(session.ownedState)}`, tone: 'warning', meaning: 'The daemon reports a state this page does not know (a newer daemon?). Update the module, or check agent-manager status.', quiet: false };
}

/** The registry-like state a row of an owned session gets from the daemon's state (what the backend derives for a row it builds from the record alone). */
function stateFromOwned(state: OwnedStateDto, live: boolean): AgentState {
  if (state === 'unknown') {
    return 'other';
  }
  if (!live) {
    return 'ended';
  }
  switch (state) {
    case 'requires_action':
      return 'needs-you';
    case 'running':
      return 'working';
    case 'idle':
      return 'idle';
    case 'exited':
    case 'interrupted':
      return 'ended';
    case 'unobserved':
      return 'other';
  }
  // Any state this page does not know: the list shows it in its own group with the raw status, never an exception.
  return 'other';
}

function folderOf(cwd: string): string {
  const parts = cwd.split(/[\\/]+/).filter((part) => part !== '');
  return parts[parts.length - 1] ?? cwd;
}

function versionOf(claudeVersion: string): string | undefined {
  return /\d+(?:\.\d+)+/.exec(claudeVersion)?.[0];
}

/**
 * A row for a session the user just launched, made from the daemon's answer, shown until the next poll of GET /sessions brings the real one (the backend then
 * builds the same kind of row from the owned record: registryPending). Nothing is invented: no transcript yet, no model, the status follows the owned state.
 */
export function rowFromOwned(dto: OwnedSessionDto, now: number): SessionRowDto {
  const live = dto.status === 'live';
  const folder = folderOf(dto.cwd);
  const version = dto.tool === undefined ? versionOf(dto.claudeVersion) : undefined;
  return {
    sessionId: dto.id,
    displayName: dto.name ?? folder,
    folder,
    cwd: dto.cwd,
    pid: dto.pid ?? 0,
    harness: dto.tool !== undefined ? TOOL_LABEL[dto.tool] : version === undefined ? 'Claude Code' : `Claude Code ${version}`,
    harnessVariant: 'default',
    ...(version === undefined ? {} : { version }),
    status: dto.state === 'running' ? 'busy' : dto.state === 'requires_action' ? 'waiting' : dto.state === 'idle' ? 'idle' : dto.state === 'unobserved' ? (dto.tool === undefined ? 'starting' : 'terminal') : dto.state,
    alive: live,
    statusUpdatedAt: now,
    state: stateFromOwned(dto.state, live),
    pinned: false,
    pinOrder: -1,
    customGroupId: null,
    customGroupOrder: -1,
    flagged: false,
    unread: false,
    seen: true,
    reason: dto.state === 'requires_action' ? 'permission prompt' : '',
    lastActivity: '',
    activityNote: dto.tool === undefined ? 'No transcript yet: Claude Code writes it with the first message.' : (dto.note ?? ''),
    subagentCount: 0,
    // No transcript yet: nothing can be read of what runs, so it is not free (the next poll replaces this row with the real one).
    adoptReadiness: { state: 'unknown', reasons: ['Cannot tell whether something is running (no transcript yet: Claude Code writes it with the first message). Treated as busy.'] },
    launchedBy: 'agent-manager',
    ownedId: dto.id,
    host: dto.hostKind,
    ownedState: dto.state,
    ...(dto.rawState === undefined ? {} : { ownedRawState: dto.rawState }),
    pendingPermissions: dto.pendingPermissions,
    ...(dto.switchFailure === undefined ? {} : { switchFailure: dto.switchFailure }),
    ...(dto.forkedFrom === undefined ? {} : { forkedFrom: dto.forkedFrom }),
    ...(dto.forkedFrom === undefined || dto.forkedAtMessage === undefined ? {} : { threadOf: { sessionId: dto.forkedFrom, messageId: dto.forkedAtMessage, ...(dto.forkedAtQuote === undefined ? {} : { quote: dto.forkedAtQuote }) } }),
    registryPending: true,
    ...(dto.tool === undefined ? {} : { tool: dto.tool, ...(dto.toolLink === undefined ? {} : { toolLink: dto.toolLink }), ...(dto.toolSessionId === undefined ? {} : { toolSessionId: dto.toolSessionId }), ...(dto.note === undefined ? {} : { toolNote: dto.note }) }),
  };
}

/** The row with what the daemon just said about the session (the answer of Stop or Resume), until the next poll says the same. */
export function applyOwnedDto(row: SessionRowDto, dto: OwnedSessionDto): SessionRowDto {
  const live = dto.status === 'live';
  const moved = row.host !== dto.hostKind;
  const { switchFailure: _previous, ...rest } = row;
  return {
    ...rest,
    ...(dto.switchFailure === undefined ? {} : { switchFailure: dto.switchFailure }),
    // A switch changes the host: the new one shows at once, and the readiness of the old one is forgotten (the next refresh reads the new process).
    ...(moved ? { host: dto.hostKind, adoptReadiness: { state: 'unknown' as const, reasons: ['The session was just handed over to another host: its state is read again at the next refresh. Treated as busy.'] } } : {}),
    ...(dto.tool === undefined ? {} : { tool: dto.tool, ...(dto.toolLink === undefined ? {} : { toolLink: dto.toolLink }), ...(dto.toolSessionId === undefined ? {} : { toolSessionId: dto.toolSessionId }), ...(dto.note === undefined ? {} : { toolNote: dto.note }) }),
    alive: live,
    ownedState: dto.state,
    ...(dto.rawState === undefined ? {} : { ownedRawState: dto.rawState }),
    pendingPermissions: dto.pendingPermissions,
    state: stateFromOwned(dto.state, live),
    status: dto.state === 'running' ? 'busy' : dto.state === 'requires_action' ? 'waiting' : dto.state === 'idle' ? 'idle' : dto.state,
  };
}
