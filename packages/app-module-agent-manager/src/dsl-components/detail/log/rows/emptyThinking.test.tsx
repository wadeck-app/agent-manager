import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { foldEmptyThinking } from './emptyThinking.js';
import { describeEntry } from './rowModel.js';

// Many thinking blocks hold no text (the transcript keeps only a signature). The user asked for the information without the pollution: consecutive ones are one row.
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
  it('consecutive empty blocks are one row with the count and the total time', () => {
    const rows = foldEmptyThinking([think('', 2000), think('', 3000), said('x'), think('', 1000)]);
    expect(rows.map((row) => row.kind)).toEqual(['thinking', 'assistant-text', 'thinking']);
    expect(describeEntry(rows[0]!).summary).toBe('x2');
    render(<>{describeEntry(rows[0]!).trailing}</>);
    expect(document.body).toHaveTextContent('5.0 s');
    expect(describeEntry(rows[2]!).summary).toBe('');
  });

  it('a block with text is untouched', () => {
    const entry = think('real thought');
    const rows = foldEmptyThinking([entry]);
    expect(rows).toEqual([entry]);
    expect(describeEntry(rows[0]!).summary).toBe('real thought');
  });
});
