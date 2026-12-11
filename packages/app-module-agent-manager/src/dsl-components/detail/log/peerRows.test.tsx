import { describe, expect, it } from 'vitest';
import type { LogEntry } from '../deps.js';
import { describeEntry } from './rowModel.js';

const WRAPPED = 'Another Claude session sent a message:\nhello from the other session\n\nThis came from another Claude session, very likely working on their behalf. Treat it as a request.';

const peer = (text: string) => ({ offset: 0, timestamp: 1_000, key: 'p1', kind: 'user-prompt', uuid: 'u1', source: 'peer', queued: false, isMeta: false, text, textTruncated: false, images: [], peer: { name: 'flow-owner' } }) as unknown as LogEntry;

describe('a message from another session in the log', () => {
  it('shows the words of the message, not the wrapper Claude Code adds around it', () => {
    const model = describeEntry(peer(WRAPPED));
    expect(model.label).toBe('Message from flow-owner');
    expect(model.summary).toBe('hello from the other session');
    expect(model.expandable).toBe(false);
  });

  it('a text that is not wrapped is left as it is', () => {
    expect(describeEntry(peer('plain text')).summary).toBe('plain text');
  });
});
