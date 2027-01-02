import type { AgentRow } from '../data/types.js';
import type { CustomGroupDto, GroupColor, GroupSort } from '../shared.js';
import type { ParsedQuery } from '../logic/forms/fuzzy.js';
import type { ViewOptions } from '../logic/list/viewOptions.js';
import { TOOL_LABEL } from '../logic/owned.js';
import { remoteDetailLine } from '../remote/remoteRows.js';

/** What every list mode receives. The rows are already filtered by the search: a list only draws what it is given. */
export interface ListProps {
  sessions: AgentRow[];
  selectedId: string | undefined;
  onSelect: (sessionId: string) => void;
  now: number;
  /** The parsed search (its free words light up the letters that matched); an empty query when nothing is typed. */
  query: ParsedQuery;
  /** The search is active: the empty states say "no match" instead of "no session". */
  searching: boolean;
  options: ViewOptions;
  /** The custom groups (Tree list only); absent where the list has none (the other modes, tests). */
  groups?: GroupsApi;
  /** The flag and unread marks (every mode); absent where the list has none (a list drawn alone in a test). */
  marks?: MarksApi;
  /** Pin and mark seen, for the menu of a row; absent where the list has none (a list drawn alone in a test). */
  rowActions?: RowActionsApi;
}

/** What the menu of a row needs to pin an agent and to mark it seen (the page owns the requests and shows a refusal). */
export interface RowActionsApi {
  pin: (session: AgentRow, pinned: boolean) => void;
  seen: (session: AgentRow) => void;
}

/** What the Custom list needs to flag an agent or mark it unread (the page owns the requests and shows a refusal). */
export interface MarksApi {
  setMarks: (sessionId: string, marks: { flag?: boolean; unread?: boolean }) => void;
}

/** What the Tree list needs to show and change the custom groups (the page owns the data and the requests). */
export interface GroupsApi {
  /** The groups in display order, with the page's local changes applied. */
  groups: CustomGroupDto[];
  /** Moves a session into a group (before the member `beforeId`, or at the end) or out of its group (`groupId` null). */
  move: (sessionId: string, groupId: string | null, beforeId?: string | null) => void;
  /** Creates a group at the end; resolves with it, or undefined when the server refused (the page shows why). */
  create: (name: string, color?: GroupColor | null) => Promise<CustomGroupDto | undefined>;
  update: (id: string, patch: { name?: string; color?: GroupColor | null; collapsed?: boolean; sort?: GroupSort; bodyColor?: GroupColor | null }) => void;
  remove: (id: string) => void;
  /** Sets the order of the groups: every group id, once. */
  reorder: (ids: string[]) => void;
}

/** The session name when it adds something to the folder (the registry name, not the folder echoed back). */
export function sessionName(session: AgentRow): string {
  return session.displayName === session.folder ? '' : session.displayName;
}

/** The second line of a row: why it needs you, what it is doing, or what it finished. Empty when there is nothing true to say. */
export function detailLine(session: AgentRow): string {
  // An agent of another machine: only what its last list answer says (no transcript is read, no seen mark exists here).
  if (session.remote !== undefined) {
    return remoteDetailLine(session);
  }
  // OpenCode and Codex: no transcript this page reads; the line says where the link to the tool session stands (calm while it waits).
  if (session.tool !== undefined) {
    const name = TOOL_LABEL[session.tool];
    return session.toolLink === 'linked' ? `${name} session linked` : session.toolLink === 'error' ? `Could not link to the ${name} session: open the row for the reason` : `Waiting for the first message (${name})`;
  }
  // A launched session whose registry file does not exist yet: nothing was said, and the row says so (the transcript starts with the first message).
  if (session.registryPending === true && session.lastActivity === '' && (session.state === 'idle' || session.state === 'working')) {
    return 'Starting... no transcript yet';
  }
  switch (session.state) {
    case 'needs-you':
      return session.reason !== '' ? session.reason : 'Waiting for you';
    case 'done':
      return session.lastActivity !== '' ? `Finished: ${session.lastActivity}` : 'Finished, not seen yet';
    case 'ended':
      return 'The process is gone';
    case 'other':
      return `Status: ${session.status}`;
    case 'working':
    case 'idle':
      return session.lastActivity;
    default:
      throw new Error(`detailLine: unhandled state ${String(session.state)}`);
  }
}
