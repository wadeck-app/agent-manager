import { describe, expect, it } from 'vitest';
import { MODEL_OPTIONS } from './launchForm.js';
import { joinHint, modelNote, modelOptionsFor, pendingModelOptions, settleModel } from './modelChoices.js';
import type { ModelsState } from './modelChoices.js';

const HAIKU = 'us.anthropic.claude-haiku-4-5-20251001-v1:0';
const ready = (choices: { value: string; label: string; hint: string }[], note = ''): ModelsState => ({ status: 'ready', choices, note });

describe('modelOptionsFor', () => {
  it('while loading or failed, the options are the static ones (no dated id is ever invented)', () => {
    expect(modelOptionsFor({ status: 'loading' })).toEqual(MODEL_OPTIONS);
    expect(modelOptionsFor({ status: 'failed', text: 'x' })).toEqual(MODEL_OPTIONS);
  });

  it('ready: the daemon choices come after the static ones', () => {
    const options = modelOptionsFor(ready([{ value: HAIKU, label: 'Haiku 4.5 (Bedrock id)', hint: 'h' }]));
    expect(options.slice(0, MODEL_OPTIONS.length)).toEqual(MODEL_OPTIONS);
    expect(options.at(-1)).toEqual({ value: HAIKU, label: 'Haiku 4.5 (Bedrock id)', hint: 'h' });
  });
});

describe('modelNote', () => {
  it('says nothing while loading or when versions are offered', () => {
    expect(modelNote({ status: 'loading' })).toBe('');
    expect(modelNote(ready([{ value: HAIKU, label: 'l', hint: 'h' }]))).toBe('');
  });

  it('gives the reason of the daemon when none is offered', () => {
    expect(modelNote(ready([], 'provider unknown: set CLAUDE_CODE_USE_BEDROCK'))).toBe('provider unknown: set CLAUDE_CODE_USE_BEDROCK');
  });

  it('a failed check is said with its text, never silent', () => {
    const note = modelNote({ status: 'failed', text: 'the daemon is not running. start it' });
    expect(note).toContain('Older versions');
    expect(note).toContain('the daemon is not running. start it');
  });

  it('a stopped daemon is said as the cause with no command (the dialog offers the Start button)', () => {
    const note = modelNote({ status: 'failed', text: 'the daemon is not running: x. run `agent-manager start --detach`', daemonDown: true });
    expect(note).toBe('Older versions are checked once the daemon is running.');
  });
});

describe('joinHint', () => {
  it('joins with a space and drops the empty parts', () => {
    expect(joinHint('a', 'b')).toBe('a b');
    expect(joinHint('a', '')).toBe('a');
    expect(joinHint('', 'b')).toBe('b');
  });
});

describe('settleModel (#200): a pending model id is judged once the provider answer is known', () => {
  const choices = [{ value: HAIKU, label: 'Haiku 4.5 (Bedrock id)', hint: 'h' }];

  it('keeps everything while loading, and the Default, and a static option', () => {
    expect(settleModel(HAIKU, { status: 'loading' })).toEqual({ model: HAIKU, note: '' });
    expect(settleModel('', ready([], 'x'))).toEqual({ model: '', note: '' });
    expect(settleModel('haiku', ready([], 'x'))).toEqual({ model: 'haiku', note: '' });
  });

  it('keeps an id that is among the offered older versions', () => {
    expect(settleModel(HAIKU, ready(choices))).toEqual({ model: HAIKU, note: '' });
  });

  it('drops an id that is not offered, and says which one and why (provider unknown: the daemon note)', () => {
    const dropped = settleModel(HAIKU, ready([], 'provider unknown: set CLAUDE_CODE_USE_BEDROCK'));
    expect(dropped.model).toBe('');
    expect(dropped.note).toContain(HAIKU);
    expect(dropped.note).toContain('provider unknown: set CLAUDE_CODE_USE_BEDROCK');
    expect(dropped.note).toContain('Default');
  });

  it('drops an id that is not offered while other versions are', () => {
    const dropped = settleModel('claude-x-1', ready(choices));
    expect(dropped.model).toBe('');
    expect(dropped.note).toContain('claude-x-1');
    expect(dropped.note).toContain('not among the older versions');
  });

  it('a failed /models drops it too, with the not-checked sentence and the failure text', () => {
    const dropped = settleModel(HAIKU, { status: 'failed', text: 'daemon down' });
    expect(dropped.model).toBe('');
    expect(dropped.note).toContain(HAIKU);
    expect(dropped.note).toContain('Older versions were not checked');
    expect(dropped.note).toContain('daemon down');
  });
});

describe('pendingModelOptions', () => {
  it('adds the pending id as an option only while loading', () => {
    expect(pendingModelOptions(HAIKU, { status: 'loading' }).at(-1)).toMatchObject({ value: HAIKU });
    expect(pendingModelOptions(HAIKU, { status: 'loading' }).at(-1)?.label).toContain('checking');
    expect(pendingModelOptions('haiku', { status: 'loading' })).toEqual(MODEL_OPTIONS);
    expect(pendingModelOptions(HAIKU, ready([]))).toEqual(MODEL_OPTIONS);
  });
});
