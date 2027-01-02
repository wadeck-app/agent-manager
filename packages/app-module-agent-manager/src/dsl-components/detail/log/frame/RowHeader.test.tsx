import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RowHeader } from './RowHeader.js';
import type { RowModel } from '../rows/rowModel.js';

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

// 2026-12-21 (d8qhek0k): at the width where the right panel is open, a row's summary crashed the page ("Maximum update depth exceeded", React error 185). The dsl-ui Text
// with `truncate` wraps itself in a Tooltip once it measures as cut, and the wrapped layout is wider (measured live: 163 of 163 px wrapped, 163 of 131 px bare): wrapped
// it is not cut, so the wrapper goes, so it is cut again, without end. jsdom has no layout: the two measures are stubbed from the live numbers.
describe('the summary of a row at the width where it is only just cut', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const measureLikeTheBrowser = (): void => {
    // The summary run is the span that holds the whole summary and no element; it is wrapped when its parent holds nothing else (the Tooltip anchor), bare when it sits among the icon and the label.
    const truncated = (element: Element): boolean => element.tagName === 'SPAN' && element.childElementCount === 0 && element.textContent === base.summary;
    const wrapped = (element: Element): boolean => element.parentElement?.childElementCount === 1;
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return truncated(this) ? 163 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return truncated(this) ? (wrapped(this) ? 163 : 131) : 0;
    });
  };

  it('settles instead of toggling its tooltip wrapper forever', () => {
    measureLikeTheBrowser();
    expect(() => renderRow(base)).not.toThrow();
  });

  it('a cut summary says the whole text in a tooltip', () => {
    // The run is cut whether or not it sits in its Tooltip wrapper (a narrower line than the "only just cut" one above).
    const truncated = (element: Element): boolean => element.tagName === 'SPAN' && element.childElementCount === 0 && element.textContent === base.summary;
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return truncated(this) ? 163 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return truncated(this) ? 100 : 0;
    });
    renderRow(base);
    fireEvent.mouseEnter(screen.getAllByText(base.summary)[0]!.parentElement!);
    expect(screen.getByRole('tooltip')).toHaveTextContent(base.summary);
  });
});
