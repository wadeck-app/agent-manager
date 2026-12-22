import { useSyncExternalStore } from 'react';
import { getBatchSlot, subscribeBatchSlot } from '@/commons/batchSlot.js';

/** The anchor of the batch bar (the slot over the log of the open detail), or null: the bar then stays at the viewport bottom. */
export function useBatchSlot(): HTMLElement | null {
  return useSyncExternalStore(subscribeBatchSlot, getBatchSlot, () => null);
}
