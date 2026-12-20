import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RowHeader } from './RowHeader.js';
import type { RowModel } from './rowModel.js';

const base: RowModel = { key: 'k', role: 'tool', icon: 'wrench', label: 'Bash', summary: 'cd C:/some/very/long/path && grep -rn "something" src', tone: 'normal', expandable: true, body: null };

const renderRow = (model: RowModel) => render(<RowHeader model={model} expandable={model.expandable} open={false} onToggle={() => undefined} now={10_000} body={null} />);

// The user's rule (2026-12-20): a tool call is ONE line. The label, the chips (lines, time) and the status are reserved, the command takes what is left and is cut.
// With wrapping on, the chips dropped under a long command and the rows had different heights.
describe('the header line of a log row', () => {
  it('a tool call never wraps onto a second line: the chips stay beside the label and the cut command', () => {
    const { container } = renderRow(base);
    expect(container.querySelector('[class*="flex-wrap"]')).toBeNull();
  });

  it('a call group is one line too', () => {
    const { container } = renderRow({ ...base, icon: 'layers', label: '3 tool calls' });
    expect(container.querySelector('[class*="flex-wrap"]')).toBeNull();
  });

  it('the other rows (a message, a notice) still flow onto further lines when narrow', () => {
    const { container } = renderRow({ ...base, role: 'meta', icon: 'info', label: 'Notice' });
    expect(container.querySelector('[class*="flex-wrap"]')).not.toBeNull();
  });
});
