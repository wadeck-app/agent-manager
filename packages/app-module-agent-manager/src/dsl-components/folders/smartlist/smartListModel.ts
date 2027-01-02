import type { Loadable } from '#dsl-components/data/useFolders.js';
import type { FolderSearchResponse } from '#dsl-components/shared.js';
import { folderName } from '#dsl-components/logic/forms/folderPicker.js';

export interface SmartItem {
  path: string;
  name: string;
  branch?: string;
  hasGit: boolean;
  /** Recent folders whose folder is gone are listed but cannot be picked. */
  missing: boolean;
}

interface RecentFolder {
  path: string;
  name: string;
  hasGit: boolean;
  exists: boolean;
  branch?: string;
}

type SearchState = Loadable<Extract<FolderSearchResponse, { ok: true }>> | undefined;

/** The folder a path sits in, for the muted text beside the name. */
export function parentText(path: string): string {
  const cut = Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/'));
  return cut <= 0 ? '' : path.slice(0, cut);
}

/** What is known about a folder, from whichever answer mentions it first (key: lower-cased path). */
export function buildKnown(recent: readonly RecentFolder[], search: SearchState): Map<string, SmartItem> {
  const map = new Map<string, SmartItem>();
  const add = (item: SmartItem): void => {
    const key = item.path.toLowerCase();
    if (!map.has(key)) {
      map.set(key, item);
    }
  };
  recent.forEach((folder) => add({ path: folder.path, name: folder.name, hasGit: folder.hasGit, missing: !folder.exists, ...(folder.branch === undefined ? {} : { branch: folder.branch }) }));
  if (search?.status === 'ready') {
    search.value.results.forEach((result) => add({ path: result.path, name: result.name, hasGit: result.hasGit, missing: false, ...(result.branch === undefined ? {} : { branch: result.branch }) }));
  }
  return map;
}

/** A path with whatever is known about it; a pin that no answer mentions has only its path. */
export function itemOf(known: ReadonlyMap<string, SmartItem>, path: string): SmartItem {
  return known.get(path.toLowerCase()) ?? { path, name: folderName(path), hasGit: false, missing: false };
}
