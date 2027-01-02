import { describe, expect, it } from 'vitest';
import type { PendingMessage } from '#dsl-components/detail/pending.js';
import type { Row } from '../rows/grouping.js';
import { pendingSlots } from './placePending.js';

function row(key: string, timestamp: number | undefined): Row {
  return { type: 'entry', key, entry: { key, kind: 'system-notice', ...(timestamp === undefined ? {} : { timestamp }) } as never };
}

function message(messageId: string, sentAt: number): PendingMessage {
  return { messageId, text: messageId, sentAt, state: 'delivered' } as PendingMessage;
}

describe('pendingSlots', () => {
  it('puts a message before the first row written after it was sent', () => {
    const rows = [row('a', 100), row('b', 200), row('c', 300)];
    const slots = pendingSlots(rows, [message('m1', 150), message('m2', 250)]);
    expect(slots.get(1)?.map((m) => m.messageId)).toEqual(['m1']);
    expect(slots.get(2)?.map((m) => m.messageId)).toEqual(['m2']);
  });

  it('keeps a message with no later row at the end', () => {
    const rows = [row('a', 100), row('b', 200)];
    expect(pendingSlots(rows, [message('m1', 500)]).get(2)?.map((m) => m.messageId)).toEqual(['m1']);
  });

  it('skips rows without a time and keeps send order inside one slot', () => {
    const rows = [row('a', undefined), row('b', 400)];
    const slots = pendingSlots(rows, [message('m1', 100), message('m2', 200)]);
    expect(slots.get(1)?.map((m) => m.messageId)).toEqual(['m1', 'm2']);
  });
});
