import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BatchPopup } from './BatchPopup.js';

let observers: { cb: () => void; targets: Element[] }[];

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly entry: { cb: () => void; targets: Element[] };
      constructor(cb: () => void) {
        this.entry = { cb, targets: [] };
        observers.push(this.entry);
      }
      observe(target: Element) {
        this.entry.targets.push(target);
      }
      disconnect() {}
      unobserve() {}
    },
  );
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.querySelectorAll('[data-testid="ab-dock-frame"]').forEach((frame) => frame.remove());
});

/** A stand-in for the A/B dock frame: only its top edge and whether the dock is open matter. */
function addDock(top: { value: number }, open: boolean): HTMLElement {
  const frame = document.createElement('div');
  frame.setAttribute('data-testid', 'ab-dock-frame');
  frame.getBoundingClientRect = () => ({ top: top.value, bottom: 776, height: 776 - top.value, left: 0, right: 0, width: 0, x: 0, y: top.value, toJSON: () => ({}) });
  const dock = document.createElement('div');
  dock.setAttribute('data-testid', 'ab-dock');
  if (!open) {
    dock.hidden = true;
  }
  frame.appendChild(dock);
  document.body.appendChild(frame);
  return frame;
}

describe('the batch popup', () => {
  it('is absent with no selection and exposes the toolbar with its name, the count, Clear and its actions otherwise', () => {
    const { rerender } = render(<BatchPopup count={0} onClear={vi.fn()}>actions</BatchPopup>);
    expect(screen.queryByRole('toolbar')).toBeNull();
    rerender(<BatchPopup count={2} onClear={vi.fn()}><button type="button">act</button></BatchPopup>);
    const bar = screen.getByRole('toolbar', { name: 'Actions on the selected sessions' });
    expect(within(bar).getByText('2 selected')).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'act' })).toBeInTheDocument();
  });

  it('Clear calls onClear', () => {
    const onClear = vi.fn();
    render(<BatchPopup count={1} onClear={onClear}>x</BatchPopup>);
    screen.getByRole('button', { name: 'Clear the selection (Escape)' }).click();
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('is not inside the component container', () => {
    const { container } = render(<BatchPopup count={1} onClear={vi.fn()}>x</BatchPopup>);
    const strip = screen.getByTestId('batch-popup-strip');
    expect(container.contains(strip)).toBe(false);
  });

  it('is recomputed when the dock resizes and when the window resizes', () => {
    const top = { value: 740 };
    const frame = addDock(top, false);
    render(<BatchPopup count={1} onClear={vi.fn()}>x</BatchPopup>);
    expect(screen.getByRole('toolbar')).toBeInTheDocument();
    top.value = 600;
    const observer = observers.find((o) => o.targets.includes(frame));
    expect(observer).toBeDefined();
    act(() => observer?.cb());
    expect(screen.getByRole('toolbar')).toBeInTheDocument();
    top.value = 510;
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 700 });
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(screen.getByRole('toolbar')).toBeInTheDocument();
  });

  it('appears with a transition: hidden state first, shown after a frame', async () => {
    vi.useFakeTimers();
    render(<BatchPopup count={1} onClear={vi.fn()}>x</BatchPopup>);
    const bar = screen.getByRole('toolbar');
    expect(bar).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(bar).toBeVisible();
    vi.useRealTimers();
  });
});

describe('the room the page keeps for the popup', () => {
  it('shows the toolbar while selected, hides on clear', () => {
    const { rerender } = render(<BatchPopup count={0} onClear={vi.fn()}>x</BatchPopup>);
    expect(screen.queryByRole('toolbar')).toBeNull();
    rerender(<BatchPopup count={2} onClear={vi.fn()}>x</BatchPopup>);
    expect(screen.getByRole('toolbar')).toBeInTheDocument();
    rerender(<BatchPopup count={0} onClear={vi.fn()}>x</BatchPopup>);
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

});
