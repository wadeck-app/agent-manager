import { describe, expect, it } from 'vitest';
import type { LogEntry } from '#dsl-components/detail/deps.js';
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

// The other format Claude Code writes: an XML tag with the sender around the text (the dsl-owner messages of this session). Its raw tag was shown as the summary.
describe('a message wrapped in a cross-session-message tag', () => {
  const TAGGED = '<cross-session-message from="uds:\\\\.\\pipe\\LOCAL\\cc-msg-9023" from-name="dsl-owner" from-mode="bypass">\nThe Dialog footer wraps its buttons.\n</cross-session-message>';

  it('a peer row shows the words, not the tag', () => {
    expect(describeEntry(peer(TAGGED)).summary).toBe('The Dialog footer wraps its buttons.');
  });

  it('a queued one (cut preview, no closing tag) shows the words too', () => {
    const queued = { offset: 0, timestamp: 1, key: 'q1', kind: 'queue-operation', operation: 'enqueue', contentKind: 'cross-session-message', contentPreview: TAGGED.replace('\n</cross-session-message>', ' ...'), queueState: 'started' } as unknown as LogEntry;
    expect(describeEntry(queued).summary).toBe('The Dialog footer wraps its buttons. ...');
  });
});
