/*
 * The bookmarks of the variant `bookmarks` of the A/B test my-messages: a message of the person marked 1 to 9 (like the numbered marks of IntelliJ), kept in
 * localStorage per session. Pure here; the hook that reads and writes the storage is detail/myMessages/useBookmarks.ts.
 */
export const MAX_BOOKMARKS = 9;

export interface Bookmark {
  /** 1 to 9: the number shown on the gutter flag. */
  number: number;
  /** The key of the transcript entry (the `data-row-key` of its row). */
  key: string;
  /** The one-line preview kept to name the bookmark when the message is not loaded. */
  line: string;
}

export const bookmarksKey = (sessionId: string): string => `agent-manager.bookmarks.${sessionId.toLowerCase()}`;

/** The stored text as bookmarks. A record that does not parse is a `problem` (said to the user), never an empty list in silence. */
export function parseBookmarks(raw: string | null): { list: Bookmark[]; problem?: string } {
  if (raw === null) {
    return { list: [] };
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) {
      throw new Error('not a list');
    }
    const list = value.map((item): Bookmark => {
      const entry = item as Partial<Bookmark> | null;
      if (entry === null || typeof entry.key !== 'string' || typeof entry.line !== 'string' || typeof entry.number !== 'number' || entry.number < 1 || entry.number > MAX_BOOKMARKS) {
        throw new Error('an entry has an unexpected shape');
      }
      return { number: entry.number, key: entry.key, line: entry.line };
    });
    return { list };
  } catch (error) {
    return { list: [], problem: `The bookmarks of this session could not be read (${String(error)}); they start empty. Mark a message again to replace the stored ones.` };
  }
}

/** Marks the message with the lowest free number, or removes its mark. At 9 marks a new one is refused with the reason. */
export function toggleBookmark(list: readonly Bookmark[], key: string, line: string): { list: Bookmark[]; problem?: string } {
  if (list.some((bookmark) => bookmark.key === key)) {
    return { list: list.filter((bookmark) => bookmark.key !== key) };
  }
  const free = Array.from({ length: MAX_BOOKMARKS }, (_unused, index) => index + 1).find((number) => !list.some((bookmark) => bookmark.number === number));
  if (free === undefined) {
    return { list: [...list], problem: `There are already ${MAX_BOOKMARKS} bookmarks: remove one to mark this message.` };
  }
  return { list: [...list, { number: free, key, line }].sort((a, b) => a.number - b.number) };
}
