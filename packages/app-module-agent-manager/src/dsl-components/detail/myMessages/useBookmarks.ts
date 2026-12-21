import { useState } from 'react';
import { bookmarksKey, parseBookmarks, toggleBookmark, type Bookmark } from '@/dsl-components/logic/bookmarks.js';

export interface Bookmarks {
  list: Bookmark[];
  /** Said to the user: an unreadable record, a tenth mark, a storage that refuses to write. */
  problem: string | undefined;
  toggle: (key: string, line: string) => void;
  remove: (key: string) => void;
}

function read(sessionId: string): { list: Bookmark[]; problem: string | undefined } {
  try {
    const parsed = parseBookmarks(localStorage.getItem(bookmarksKey(sessionId)));
    return { list: parsed.list, problem: parsed.problem };
  } catch (error) {
    return { list: [], problem: `The bookmarks could not be read from this browser (${String(error)}); they only last while this page stays open.` };
  }
}

/** The bookmarks of one session, kept in localStorage (this browser only). Every failure is returned as `problem`, never swallowed. */
export function useBookmarks(sessionId: string): Bookmarks {
  const [state, setState] = useState(() => read(sessionId));
  const save = (list: Bookmark[], problem: string | undefined): void => {
    let writeProblem = problem;
    try {
      localStorage.setItem(bookmarksKey(sessionId), JSON.stringify(list));
    } catch (error) {
      writeProblem = `The bookmarks could not be saved in this browser (${String(error)}); they only last while this page stays open.`;
    }
    setState({ list, problem: writeProblem });
  };
  return {
    list: state.list,
    problem: state.problem,
    toggle: (key, line) => {
      const next = toggleBookmark(state.list, key, line);
      save(next.list, next.problem);
    },
    remove: (key) => save(state.list.filter((bookmark) => bookmark.key !== key), undefined),
  };
}
