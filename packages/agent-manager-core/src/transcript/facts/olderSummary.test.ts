import { describe, expect, it } from 'vitest';
import { OLDER_MESSAGE_CHARS, summarizeOlder } from './olderSummary.js';

const j = (...entries: object[]): string => entries.map((entry) => JSON.stringify(entry)).join('\n') + '\n';
const user = (content: unknown, extra: object = {}, cwd = '/work/shop') => ({ type: 'user', cwd, message: { role: 'user', content }, ...extra });
const assistant = (model: string, text = 'SECRET assistant text') => ({ type: 'assistant', message: { model, content: [{ type: 'text', text }] } });
const whole = (text: string) => summarizeOlder({ head: text, tail: '', headIsWholeFile: true, tailStartsFile: false });

describe('summarizeOlder', () => {
  it('skips harness entries and meta, takes the first real prompt, the first cwd and the last model', () => {
    const head = j(
      user('<local-command-caveat>Caveat: do not answer</local-command-caveat>', { isMeta: true }),
      user('<command-name>/clear</command-name><command-message>clear</command-message><command-args></command-args>', {}, '/other'),
      user('<system-reminder>x</system-reminder>'),
      user([{ type: 'tool_result', content: 'tool data' }]),
      user('  fix the\n login   bug  '),
      assistant('claude-opus-4-1'),
      user('second prompt'),
      assistant('claude-sonnet-4-5'),
      assistant('<synthetic>'),
    );
    expect(whole(head)).toEqual({ cwd: '/work/shop', title: '', firstMessage: 'fix the login bug', model: 'claude-sonnet-4-5' });
  });

  it('takes the text blocks of an array prompt', () => {
    expect(whole(j(user([{ type: 'text', text: 'hello' }, { type: 'image', source: {} }, { type: 'text', text: 'there' }]))).firstMessage).toBe('hello there');
  });

  it('cuts the message to one line of at most 140 characters', () => {
    const out = whole(j(user('word '.repeat(100)))).firstMessage;
    expect(out).toHaveLength(OLDER_MESSAGE_CHARS);
    expect(out.endsWith('...')).toBe(true);
    expect(out).not.toContain('\n');
  });

  it('title: the last custom-title of the tail wins over ai-title and agent-name, which win in that order', () => {
    const head = j(user('hi'), { type: 'custom-title', customTitle: 'old', sessionId: 's' });
    const tail = j({ type: 'agent-name', agentName: 'agent' }, { type: 'ai-title', aiTitle: 'ai' }, { type: 'custom-title', customTitle: 'new' });
    expect(summarizeOlder({ head, tail, headIsWholeFile: false, tailStartsFile: false }).title).toBe('new');
    expect(whole(j({ type: 'agent-name', agentName: 'agent' }, { type: 'ai-title', aiTitle: 'ai' })).title).toBe('ai');
    expect(whole(j({ type: 'agent-name', agentName: 'agent' })).title).toBe('agent');
  });

  it('a title and a model in the tail only, a prompt in the head', () => {
    const out = summarizeOlder({ head: j(user('first')), tail: 'cut-line}\n' + j(assistant('m1'), { type: 'ai-title', aiTitle: 'T' }), headIsWholeFile: false, tailStartsFile: false });
    expect(out).toMatchObject({ title: 'T', model: 'm1', firstMessage: 'first' });
  });

  it('none of them: empty strings, no guess', () => {
    expect(whole(j({ type: 'mode', mode: 'x' }))).toEqual({ cwd: '', title: '', firstMessage: '', model: '' });
  });

  it('a head line cut by the window is dropped, and so is a cut first line of the tail', () => {
    const complete = j(user('real prompt'));
    const cut = JSON.stringify(user('cut prompt')).slice(0, 40);
    expect(summarizeOlder({ head: complete + cut, tail: '', headIsWholeFile: false, tailStartsFile: false }).firstMessage).toBe('real prompt');
    const tailCut = '"model":"x"}}\n' + j({ type: 'ai-title', aiTitle: 'ok' });
    expect(summarizeOlder({ head: '', tail: tailCut, headIsWholeFile: true, tailStartsFile: false })).toMatchObject({ title: 'ok', model: '' });
    // A last line without a newline IS complete when the head is the whole file.
    expect(whole(JSON.stringify(user('no newline'))).firstMessage).toBe('no newline');
    // The only line of the head is cut: nothing to say.
    expect(summarizeOlder({ head: cut, tail: '', headIsWholeFile: false, tailStartsFile: false })).toEqual({ cwd: '', title: '', firstMessage: '', model: '' });
  });

  it('empty file and no cwd', () => {
    expect(whole('')).toEqual({ cwd: '', title: '', firstMessage: '', model: '' });
    expect(whole(j({ type: 'user', message: { content: 'hi' } })).cwd).toBe('');
  });

  it('never returns assistant text or tool data', () => {
    const out = JSON.stringify(whole(j(user('p'), assistant('m', 'TOPSECRET'), { type: 'assistant', message: { model: 'm', content: [{ type: 'tool_use', name: 'Bash', input: { command: 'rm -rf TOOLDATA' } }] } })));
    expect(out).not.toMatch(/TOPSECRET|TOOLDATA/);
  });
});
