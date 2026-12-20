import { useRef } from 'react';

/**
 * True while the selected session is still the one the page was opened on (the address named it at the first render, nothing else was selected since, nor none).
 * Every answer of the page sources was requested after that selection, so none is stale for it; once the selection changes it stays false for the page's life.
 */
export function useSelectionUntouched(selectedId: string | undefined): boolean {
  const openedOn = useRef(selectedId);
  const untouched = useRef(true);
  if (selectedId !== openedOn.current) {
    untouched.current = false;
  }
  return untouched.current;
}
