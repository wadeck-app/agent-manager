import { useCallback, useState } from 'react';

export const NOT_IN_LOG =
  'This message is not drawn in the log right now: it is older than the part loaded (scroll to the top of the log or use "Load older entries"), or a filter of the log hides it.';

/** Scrolls the log of the open detail pane to the row of an entry and puts the focus on it (so a keyboard user lands there). False when the row is not drawn. */
export function jumpToMessage(key: string): boolean {
  const rows = document.querySelectorAll<HTMLElement>('[data-agent-detail] [data-row-key]');
  const row = Array.from(rows).find((candidate) => candidate.dataset['rowKey'] === key);
  if (row === undefined) {
    return false;
  }
  const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  row.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
  row.setAttribute('tabindex', '-1');
  row.focus({ preventScroll: true });
  return true;
}

/** `jump(key)` and the sentence to show when the row is not there (cleared by the next jump that works). */
export function useJump(): { jump: (key: string) => void; note: string | undefined } {
  const [note, setNote] = useState<string | undefined>(undefined);
  const jump = useCallback((key: string) => setNote(jumpToMessage(key) ? undefined : NOT_IN_LOG), []);
  return { jump, note };
}
