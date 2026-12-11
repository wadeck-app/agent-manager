import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { LogEntry } from '../deps.js';
import { EMPTY_THINKING_VARIANTS, shapeEmptyThinking } from './emptyThinking.js';
import { describeEntry } from './rowModel.js';

// Many thinking blocks hold no text (the transcript keeps only a signature); each drew a row saying so. The user asked for the information without the pollution.
let n = 0;
const think = (text: string, durationMs?: number): LogEntry => {
  n += 1;
  return { key: `t${n}`, offset: n, timestamp: n, kind: 'thinking', collapsible: true, text, textTruncated: false, textBytes: text.length, ...(durationMs === undefined ? {} : { durationMs }) } as unknown as LogEntry;
};
const said = (text: string): LogEntry => {
  n += 1;
  return { key: `a${n}`, offset: n, timestamp: n, kind: 'assistant-text', text } as unknown as LogEntry;
};

describe('empty thinking blocks', () => {
  it('has the current look and four others, current first', () => {
    expect(EMPTY_THINKING_VARIANTS.map((variant) => variant.id)).toEqual(['current', 'hidden', 'bare', 'folded', 'tooltip']);
  });

  it('current: nothing changes', () => {
    const entries = [think(''), said('x')];
    expect(shapeEmptyThinking(entries, 'current')).toEqual(entries);
  });

  it('hidden: empty blocks are dropped, a block with text stays', () => {
    const kept = think('I should check');
    expect(shapeEmptyThinking([think(''), kept, said('x')], 'hidden')).toEqual([kept, expect.objectContaining({ kind: 'assistant-text' })]);
  });

  it('bare: the row stays, without the sentence that says there is no text', () => {
    const [entry] = shapeEmptyThinking([think('', 4000)], 'bare');
    const model = describeEntry(entry!);
    expect(model.summary).toBe('');
    expect(model.label).toBe('Thinking');
    render(<>{model.trailing}</>);
    expect(document.body).toHaveTextContent('4.0 s');
  });

  it('folded: consecutive empty blocks are one row with the count and the total time', () => {
    const rows = shapeEmptyThinking([think('', 2000), think('', 3000), said('x'), think('', 1000)], 'folded');
    expect(rows.map((row) => row.kind)).toEqual(['thinking', 'assistant-text', 'thinking']);
    expect(describeEntry(rows[0]!).summary).toBe('x2');
    render(<>{describeEntry(rows[0]!).trailing}</>);
    expect(document.body).toHaveTextContent('5.0 s');
    expect(describeEntry(rows[2]!).summary).toBe('');
  });

  it('tooltip: bare, the explanation is in the tooltip of the row', () => {
    const [entry] = shapeEmptyThinking([think('')], 'tooltip');
    const model = describeEntry(entry!);
    expect(model.summary).toBe('');
    expect(model.tooltip).toMatch(/keeps no text/);
  });

  it('a block with text is untouched by every variant', () => {
    const entry = think('real thought');
    for (const variant of EMPTY_THINKING_VARIANTS) {
      expect(describeEntry(shapeEmptyThinking([entry], variant.id)[0]!).summary).toBe('real thought');
    }
  });
});
