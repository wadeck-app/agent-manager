import type { OlderSession } from '#dsl-components/shared.js';
import { compactDuration } from '../time.js';

/** The windows the dialog offers (the route clamps to 1..30). */
export const OLDER_DAY_CHOICES = [7, 14, 30] as const;
export type OlderDays = (typeof OLDER_DAY_CHOICES)[number];
export const OLDER_DEFAULT_DAYS: OlderDays = 14;

/** Rows whose title, first message, project or folder holds every word of the search (case-insensitive). An empty search keeps every row. */
export function filterOlder(rows: readonly OlderSession[], search: string): OlderSession[] {
  const words = search.toLowerCase().split(/\s+/).filter((word) => word !== '');
  if (words.length === 0) {
    return [...rows];
  }
  return rows.filter((row) => {
    const haystack = `${row.title}\n${row.firstMessage}\n${row.project}\n${row.cwd}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/** "3h ago", "2d ago", "<1m ago": the last write of the transcript. Empty when the date cannot be read. */
export function olderAge(lastActivityAt: string, now: number): string {
  const at = Date.parse(lastActivityAt);
  if (Number.isNaN(at)) {
    return '';
  }
  const compact = compactDuration(now - at);
  return compact === '' ? '' : `${compact} ago`;
}

/** What names the row: the title, else the first message, else the session id (a fact, never invented text). */
export function olderName(row: OlderSession): string {
  if (row.title !== '') {
    return row.title;
  }
  return row.firstMessage !== '' ? row.firstMessage : row.sessionId;
}

/** Why the Resume button of a row is off (empty when it is on). */
export function olderBlockedText(row: OlderSession): string {
  if (row.resumable) {
    return '';
  }
  switch (row.blockedReason) {
    case 'cwd-missing':
      return `The folder ${row.cwd} no longer exists, so this session cannot be resumed there. Restore the folder, then open this list again.`;
    case 'no-cwd':
      return 'The transcript names no working folder, so there is nowhere to resume it. Resume it from a terminal with claude --resume.';
    case 'unreadable':
      return 'The transcript could not be read (locked or removed). Open this list again in a moment.';
    case undefined:
      return 'This session cannot be resumed.';
  }
}
