import { describe, expect, it } from 'vitest';
import { row } from '#dsl-components/detail/deps.js';
import { emptyLogText, NO_MESSAGES_YET } from './emptyLogText.js';

const SERVER_NOTE = 'No transcript yet for this session: The session may not have written a transcript yet (no prompt sent), or it was deleted by the Claude Code retention setting.';

describe('emptyLogText', () => {
  it('says calmly that a live Web session that has no transcript waits for a first message, without the retention text', () => {
    const text = emptyLogText(row({ ownedId: 'a', ownedState: 'idle', host: 'stream-json' }), SERVER_NOTE);
    expect(text).toBe(NO_MESSAGES_YET);
    expect(text).not.toMatch(/retention|deleted/i);
  });

  it('says that the first message is being worked on for a running Web session with no transcript yet', () => {
    const text = emptyLogText(row({ ownedId: 'a', ownedState: 'running', host: 'stream-json' }), SERVER_NOTE);
    expect(text).toMatch(/first message/);
    expect(text).not.toMatch(/retention|deleted/i);
  });

  it('keeps the server note for an ended owned session', () => {
    expect(emptyLogText(row({ ownedId: 'a', ownedState: 'exited', host: 'stream-json' }), SERVER_NOTE)).toBe(SERVER_NOTE);
    expect(emptyLogText(row({ ownedId: 'a', ownedState: 'interrupted', host: 'stream-json' }), SERVER_NOTE)).toBe(SERVER_NOTE);
  });

  it('keeps the server note for a discovered session, and for a terminal (hc) session whose messages are typed elsewhere', () => {
    expect(emptyLogText(row({}), SERVER_NOTE)).toBe(SERVER_NOTE);
    expect(emptyLogText(row({ ownedId: 'a', ownedState: 'unobserved', host: 'hc' }), SERVER_NOTE)).toBe(SERVER_NOTE);
  });

  it('keeps any other note (an error-like text the server sent) and the default text when there is none', () => {
    expect(emptyLogText(row({ ownedId: 'a', ownedState: 'idle', host: 'stream-json' }), 'Something else.')).toBe('Something else.');
    expect(emptyLogText(row({}), '')).toBe('The transcript has no entry yet.');
  });
});
