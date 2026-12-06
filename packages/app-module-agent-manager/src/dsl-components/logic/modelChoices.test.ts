import { describe, expect, it } from 'vitest';
import { MODEL_OPTIONS } from './launchForm.js';
import { joinHint, modelNote, modelOptionsFor } from './modelChoices.js';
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
});

describe('joinHint', () => {
  it('joins with a space and drops the empty parts', () => {
    expect(joinHint('a', 'b')).toBe('a b');
    expect(joinHint('a', '')).toBe('a');
    expect(joinHint('', 'b')).toBe('b');
  });
});
