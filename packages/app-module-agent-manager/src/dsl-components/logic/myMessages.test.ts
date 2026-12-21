import { describe, expect, it } from 'vitest';
import type { LogEntry } from '../shared.js';
import { collectMyMessages, fillText, isHumanPrompt, MY_MESSAGES_CAP, oneLine, recallStep } from './myMessages.js';

function prompt(index: number, text: string, extra: Record<string, unknown> = {}): LogEntry {
  return { kind: 'user-prompt', key: `p${index}`, offset: index * 10, timestamp: 1_000 + index, uuid: `u${index}`, source: 'human', queued: false, isMeta: false, text, textTruncated: false, textBytes: text.length, images: [], ...extra } as unknown as LogEntry;
}
const assistant = (index: number): LogEntry => ({ kind: 'assistant-text', key: `a${index}`, offset: index * 10, text: 'ok' }) as unknown as LogEntry;

describe('isHumanPrompt: only what the person wrote', () => {
  it('accepts a typed prompt, an older line nothing identifies and a message sent from this page', () => {
    expect(isHumanPrompt(prompt(1, 'hello'))).toBe('hello');
    expect(isHumanPrompt(prompt(2, 'older', { source: 'other' }))).toBe('older');
    expect(isHumanPrompt(prompt(3, 'wrapper', { source: 'peer', webReply: { messageId: 'm', text: 'the words I wrote' } }))).toBe('the words I wrote');
  });

  it('rejects what the harness, a peer, a sub-agent or the tools injected', () => {
    expect(isHumanPrompt(prompt(1, '<command-name>/compact</command-name>', { harness: { label: 'Command /compact', summary: '' } }))).toBeUndefined();
    expect(isHumanPrompt(prompt(2, 'from another session', { source: 'peer' }))).toBeUndefined();
    expect(isHumanPrompt(prompt(3, 'done', { source: 'task-notification' }))).toBeUndefined();
    expect(isHumanPrompt(prompt(4, 'injected', { source: 'injected' }))).toBeUndefined();
    expect(isHumanPrompt(prompt(5, 'sub-agent prompt', { ownerAgentId: 'agent1' }))).toBeUndefined();
    expect(isHumanPrompt(prompt(6, 'meta', { isMeta: true }))).toBeUndefined();
    expect(isHumanPrompt(assistant(7))).toBeUndefined();
  });

  it('rejects an empty or blank prompt', () => {
    expect(isHumanPrompt(prompt(1, '   \n '))).toBeUndefined();
  });
});

describe('oneLine', () => {
  it('collapses line breaks and runs of spaces', () => {
    expect(oneLine('a\n\n  b\tc', 50)).toBe('a b c');
  });
  it('cuts a long text with an ellipsis, never above the limit', () => {
    const cut = oneLine('x'.repeat(500), 40);
    expect(cut).toHaveLength(40);
    expect(cut.endsWith('...')).toBe(true);
  });
});

describe('collectMyMessages', () => {
  it('lists the newest first and counts nothing hidden when everything fits', () => {
    const entries = [prompt(1, 'first'), assistant(2), prompt(3, 'second')];
    const found = collectMyMessages(entries, false);
    expect(found.items.map((item) => item.text)).toEqual(['second', 'first']);
    expect(found.hiddenLoaded).toBe(0);
    expect(found.olderUnloaded).toBe(false);
  });

  it('keeps the last MY_MESSAGES_CAP and says how many loaded ones are left out', () => {
    const entries = Array.from({ length: MY_MESSAGES_CAP + 7 }, (_unused, index) => prompt(index, `message ${index}`));
    const found = collectMyMessages(entries, false);
    expect(found.items).toHaveLength(MY_MESSAGES_CAP);
    expect(found.items[0]!.text).toBe(`message ${MY_MESSAGES_CAP + 6}`);
    expect(found.hiddenLoaded).toBe(7);
  });

  it('says that older entries are not loaded yet', () => {
    expect(collectMyMessages([prompt(1, 'a')], true).olderUnloaded).toBe(true);
  });

  it('numbers the messages from the oldest shown (1) to the newest', () => {
    const found = collectMyMessages([prompt(1, 'a'), prompt(2, 'b'), prompt(3, 'c')], false);
    expect(found.items.map((item) => item.number)).toEqual([3, 2, 1]);
  });

  it('gives the row key of the log and keeps the full text next to the one-line preview', () => {
    const long = `${'word '.repeat(200)}\nsecond line`;
    const [item] = collectMyMessages([prompt(1, long)], false).items;
    expect(item!.key).toBe('p1');
    expect(item!.text).toBe(long);
    expect(item!.line).not.toContain('\n');
    expect(item!.line.length).toBeLessThan(long.length);
  });
});

describe('fillText: a draft is never overwritten silently', () => {
  it('replaces or appends on the choice of the user', () => {
    expect(fillText('draft', 'old', 'replace')).toBe('old');
    expect(fillText('draft', 'old', 'append')).toBe('draft\n\nold');
  });
  it('appending to a blank draft is just the message', () => {
    expect(fillText('  ', 'old', 'append')).toBe('old');
  });
});

describe('recallStep: ArrowUp and ArrowDown in the field', () => {
  const messages = ['newest', 'middle', 'oldest'];

  it('ArrowUp on an empty field recalls the newest message, again goes older and stops at the oldest', () => {
    expect(recallStep({ text: '', index: undefined, messages, key: 'ArrowUp' })).toEqual({ text: 'newest', index: 0 });
    expect(recallStep({ text: 'newest', index: 0, messages, key: 'ArrowUp' })).toEqual({ text: 'middle', index: 1 });
    expect(recallStep({ text: 'oldest', index: 2, messages, key: 'ArrowUp' })).toEqual({ text: 'oldest', index: 2, atEnd: true });
  });

  it('ArrowDown goes newer and, past the newest, gives the empty field back', () => {
    expect(recallStep({ text: 'middle', index: 1, messages, key: 'ArrowDown' })).toEqual({ text: 'newest', index: 0 });
    expect(recallStep({ text: 'newest', index: 0, messages, key: 'ArrowDown' })).toEqual({ text: '', index: undefined });
  });

  it('does nothing on a field with text of its own: the draft is not touched', () => {
    expect(recallStep({ text: 'my draft', index: undefined, messages, key: 'ArrowUp' })).toBeUndefined();
    // The recalled text was edited: the cycle is over.
    expect(recallStep({ text: 'newest, edited', index: 0, messages, key: 'ArrowUp' })).toBeUndefined();
  });

  it('does nothing without messages, and ArrowDown on an empty field does nothing', () => {
    expect(recallStep({ text: '', index: undefined, messages: [], key: 'ArrowUp' })).toBeUndefined();
    expect(recallStep({ text: '', index: undefined, messages, key: 'ArrowDown' })).toBeUndefined();
  });
});
