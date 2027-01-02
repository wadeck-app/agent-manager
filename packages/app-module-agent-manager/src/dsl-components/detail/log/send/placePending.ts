import type { PendingMessage } from '#dsl-components/detail/pending.js';
import type { Row } from '../rows/grouping.js';

/** The time of a row (the first entry it shows), undefined when the transcript line has none. */
export function rowTime(row: Row): number | undefined {
  if (row.type === 'entry') {
    return row.entry.timestamp;
  }
  if (row.type === 'group') {
    return row.calls[0]?.timestamp;
  }
  return row.entries[0]?.timestamp;
}

/**
 * For each pending message, the index of the row it must come before: the first row written after the click. A message with no later row (or only rows
 * without a time) stays at the end. Without this, a message the transcript never echoes as a prompt (a slash command is logged as a local-command line) sat
 * below newer rows.
 */
export function pendingSlots(rows: readonly Row[], pending: readonly PendingMessage[]): Map<number, PendingMessage[]> {
  const slots = new Map<number, PendingMessage[]>();
  for (const message of pending) {
    let slot = rows.length;
    for (let index = 0; index < rows.length; index += 1) {
      const time = rowTime(rows[index]!);
      if (time !== undefined && time > message.sentAt) {
        slot = index;
        break;
      }
    }
    slots.set(slot, [...(slots.get(slot) ?? []), message]);
  }
  return slots;
}
