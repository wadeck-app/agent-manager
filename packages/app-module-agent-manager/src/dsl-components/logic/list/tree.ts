import { ATTENTION, worstState, type AgentState, type SessionRowDto } from '../states.js';
import { sortForState } from './grouping.js';

export interface FolderNode {
  /** The working directory, the identity of the folder. */
  cwd: string;
  /** Last directory of the path. */
  folder: string;
  /** The parent path to show muted, only when another folder has the same last directory (otherwise empty). */
  disambiguation: string;
  /** The worst state of its sessions: what the folder shows when collapsed. */
  rollup: AgentState;
  sessions: SessionRowDto[];
  /** The machine of a folder that belongs to another machine (its agents are read-only here); absent for a folder of this machine. */
  machine?: string;
}

/** The identity of the folder of a session: its working directory, prefixed by its machine when it is not this one. */
function treeKey(session: SessionRowDto): string {
  return session.remote === undefined ? session.cwd : `${session.remote.row.peer}:${session.cwd}`;
}

/** The path without its last directory ("/work/shop" gives "/work"), with either separator. */
export function parentPath(cwd: string): string {
  const trimmed = cwd.replace(/[\\/]+$/, '');
  const cut = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'));
  return cut <= 0 ? '' : trimmed.slice(0, cut);
}

/** Folders by working directory, the most urgent first (then the largest, then by name); inside a folder the sessions most urgent first. */
export function buildTree(sessions: readonly SessionRowDto[]): FolderNode[] {
  const byCwd = new Map<string, SessionRowDto[]>();
  for (const session of sessions) {
    // A folder of another machine is never the folder of the same name here: its key carries the machine.
    const key = treeKey(session);
    const list = byCwd.get(key);
    if (list === undefined) {
      byCwd.set(key, [session]);
    } else {
      list.push(session);
    }
  }
  const nodes: FolderNode[] = [...byCwd.entries()].map(([cwd, list]) => {
    const ordered = [...list].sort((a, b) => ATTENTION[b.state] - ATTENTION[a.state] || sortForState(a.state)(a, b));
    return { cwd, folder: list[0]?.folder ?? cwd, disambiguation: '', ...(list[0]?.remote === undefined ? {} : { machine: list[0].remote.row.peer }), rollup: worstState(list.map((session) => session.state)) ?? 'idle', sessions: ordered };
  });
  const sameName = new Map<string, number>();
  for (const node of nodes) {
    sameName.set(node.folder, (sameName.get(node.folder) ?? 0) + 1);
  }
  for (const node of nodes) {
    // A folder of another machine always names its machine (the folder alone would read as one of this machine's); a local one only when another has the same name.
    if (node.machine !== undefined) {
      node.disambiguation = node.machine;
    } else if ((sameName.get(node.folder) ?? 0) > 1) {
      node.disambiguation = parentPath(node.cwd);
    }
  }
  return nodes.sort((a, b) => ATTENTION[b.rollup] - ATTENTION[a.rollup] || b.sessions.length - a.sessions.length || a.folder.localeCompare(b.folder) || a.cwd.localeCompare(b.cwd));
}

/** The sessions as one flat list, the most urgent first (the tree with the folders left out). */
export function flatByUrgency(sessions: readonly SessionRowDto[]): SessionRowDto[] {
  return [...sessions].sort((a, b) => ATTENTION[b.state] - ATTENTION[a.state] || sortForState(a.state)(a, b));
}

/** Folders that do not need you: the ones the "only what needs attention" expansion starts collapsed. */
export function quietFolders(nodes: readonly FolderNode[]): string[] {
  return nodes.filter((node) => node.rollup !== 'needs-you' && node.rollup !== 'done' && node.rollup !== 'other').map((node) => node.cwd);
}
