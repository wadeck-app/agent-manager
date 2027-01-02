import type { Loadable } from '#dsl-components/data/useFolders.js';
import { fuzzyScore } from '#dsl-components/logic/forms/fuzzy.js';
import type { FolderEntryDto, FolderListResponse } from '#dsl-components/shared.js';

export type FolderRow = { kind: 'folder'; path: string; entry: FolderEntryDto; depth: number; expanded: boolean };

export type TreeRow =
  | FolderRow
  | { kind: 'loading' | 'empty' | 'truncated'; key: string; depth: number; limit?: number; filtered?: boolean }
  | { kind: 'failed'; key: string; depth: number; path: string; text: string };

type ListOk = Extract<FolderListResponse, { ok: true }>;

/** The names that match the filter (a fuzzy match, the order of the folder kept). */
function matching(entries: readonly FolderEntryDto[], filter: string): FolderEntryDto[] {
  return filter.trim() === '' ? [...entries] : entries.filter((entry) => fuzzyScore(filter.trim(), entry.name) !== undefined);
}

/** The roots as folder entries (a root has no git state of its own). */
export function rootEntriesOf(roots: ReadonlyArray<{ name: string; path: string }>): FolderEntryDto[] {
  return roots.map((root) => ({ name: root.name, path: root.path, hasGit: false, isRecent: false, isKnownProject: false, isLink: false }));
}

/** The visible rows, depth first: open folders list what they hold (or a loading, failed, empty or truncated line). */
export function buildRows(rootEntries: readonly FolderEntryDto[], expanded: ReadonlySet<string>, lists: Readonly<Record<string, Loadable<ListOk>>>, filter: string): TreeRow[] {
  const out: TreeRow[] = [];
  const walk = (entries: readonly FolderEntryDto[], depth: number): void => {
    // The roots are never filtered away: the filter narrows what is inside them.
    for (const entry of depth === 0 ? entries : matching(entries, filter)) {
      const open = expanded.has(entry.path);
      out.push({ kind: 'folder', path: entry.path, entry, depth, expanded: open });
      if (!open) {
        continue;
      }
      const list = lists[entry.path];
      if (list === undefined || list.status === 'loading') {
        out.push({ kind: 'loading', key: `${entry.path}#loading`, depth: depth + 1 });
      } else if (list.status === 'failed') {
        out.push({ kind: 'failed', key: `${entry.path}#failed`, depth: depth + 1, path: entry.path, text: list.text });
      } else {
        const shown = matching(list.value.entries, filter);
        if (shown.length === 0) {
          out.push({ kind: 'empty', key: `${entry.path}#empty`, depth: depth + 1, filtered: list.value.entries.length > 0 });
        }
        walk(list.value.entries, depth + 1);
        if (list.value.truncated) {
          out.push({ kind: 'truncated', key: `${entry.path}#truncated`, depth: depth + 1, limit: list.value.limit });
        }
      }
    }
  };
  walk(rootEntries, 0);
  return out;
}

/** What each key does on the folder rows (the rows are the folders only, in display order). */
export function keyActions(
  folders: readonly FolderRow[],
  index: number,
  handlers: { move: (path: string | undefined) => void; toggle: (path: string, open: boolean) => void; choose: (row: FolderRow) => void },
): Record<string, () => void> | undefined {
  const row = folders[index];
  if (row === undefined) {
    return undefined;
  }
  const { move, toggle, choose } = handlers;
  return {
    ArrowDown: () => move(folders[Math.min(index + 1, folders.length - 1)]?.path),
    ArrowUp: () => move(folders[Math.max(index - 1, 0)]?.path),
    Home: () => move(folders[0]?.path),
    End: () => move(folders[folders.length - 1]?.path),
    ArrowRight: () => {
      if (!row.expanded) {
        toggle(row.path, true);
      } else {
        move(folders[index + 1]?.depth === row.depth + 1 ? folders[index + 1]?.path : undefined);
      }
    },
    ArrowLeft: () => {
      if (row.expanded) {
        toggle(row.path, false);
      } else {
        // The parent is the closest row above that is one level up.
        move([...folders.slice(0, index)].reverse().find((candidate) => candidate.depth === row.depth - 1)?.path);
      }
    },
    Enter: () => choose(row),
    ' ': () => choose(row),
  };
}
