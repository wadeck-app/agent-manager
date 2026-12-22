/**
 * The anchor of the batch bar while a session detail is open: a slot at the bottom of the log area, so the bar floats over the log and never over the reply box.
 * Module-level store: the bar (list pane) and the slot (detail pane) are in different branches of the page.
 */
let slot: HTMLElement | null = null;
const listeners = new Set<() => void>();

/** Called by the slot element (ref callback): the element on mount, null on unmount. */
export function setBatchSlot(element: HTMLElement | null): void {
  slot = element;
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeBatchSlot(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The slot element of the open detail, or null when no session is open (the bar then stays at the viewport bottom). */
export function getBatchSlot(): HTMLElement | null {
  return slot;
}
