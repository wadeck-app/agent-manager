import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { describeEntry } from '../rows/rowModel.js';
import { markQueue } from './queueRows.js';

// The person's own message typed while the agent is busy is written as "queue-operation enqueue", then "remove absorbed_mid_turn" (same text) or "dequeue"
// (no text). The log said "Queue enqueue (text): ..." and "Queue remove absorbed_mid_turn (text): ...": two raw lines, no sign they are the person's message.
let n = 0;
function op(operation: string, extra: Record<string, unknown> = {}): LogEntry {
  n += 1;
  return { key: `q${n}`, offset: n, timestamp: 1_000 + n, kind: 'queue-operation', operation, ...extra } as unknown as LogEntry;
}
const text = (operation: string, preview: string, extra: Record<string, unknown> = {}): LogEntry => op(operation, { contentKind: 'text', contentPreview: preview, ...extra });
const queueOf = (entries: LogEntry[]) => markQueue(entries).filter((entry) => entry.kind === 'queue-operation');

describe('queued messages of the person', () => {
  it('a message still queued is waiting', () => {
    const [entry] = queueOf([text('enqueue', 'refresh the page')]);
    expect(entry).toMatchObject({ queueState: 'waiting' });
    const model = describeEntry(entry!);
    expect(model.label).toBe('You, queued');
    expect(model.summary).toBe('refresh the page');
  });

  it('the remove absorbed_mid_turn of the same text folds into its enqueue: one row, read by the agent', () => {
    const rows = queueOf([text('enqueue', 'refresh the page'), text('remove', 'refresh the page', { reason: 'absorbed_mid_turn' })]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ queueState: 'absorbed' });
    expect(describeEntry(rows[0]!).summary).toBe('refresh the page');
    expect(describeEntry(rows[0]!).label).toBe('You, queued');
    render(<>{describeEntry(rows[0]!).trailing}</>);
    expect(document.body).toHaveTextContent('read mid-turn');
  });

  it('a dequeue (no text) pairs with the oldest waiting enqueue', () => {
    const rows = queueOf([text('enqueue', 'first'), text('enqueue', 'second'), op('dequeue')]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ queueState: 'started' });
    expect(rows[1]).toMatchObject({ queueState: 'waiting' });
  });

  it('a dequeue of a task notification takes its place in the queue first, not the person message', () => {
    const rows = queueOf([op('enqueue', { contentKind: 'task-notification', contentPreview: '<task-notification>' }), text('enqueue', 'mine'), op('dequeue')]);
    expect(rows.find((entry) => entry.kind === 'queue-operation' && entry.contentKind === 'text')).toMatchObject({ queueState: 'waiting' });
  });

  it('a remove with no enqueue in the list stays visible, never hidden by mistake', () => {
    expect(queueOf([text('remove', 'older', { reason: 'absorbed_mid_turn' })])).toHaveLength(1);
  });

  it('a message of another session says so', () => {
    const [entry] = queueOf([op('enqueue', { contentKind: 'cross-session-message', contentPreview: '<cross-session-message from="x">hi' })]);
    expect(describeEntry(entry!).label).toBe('Another session, queued');
  });

  it('a task notification keeps its plain row', () => {
    const [entry] = queueOf([op('enqueue', { contentKind: 'task-notification', contentPreview: '<task-notification>' })]);
    expect(describeEntry(entry!).label).toBe('Queue');
  });
});
