import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BannerStackProvider } from '../banner/BannerStack.js';
import { BannerStackSlot } from '../banner/BannerStackSlot.js';
import { StackedBanner } from '../banner/StackedBanner.js';
import type { ActionResult } from './actionResult.js';

// User feedback 2026-12-06: Retry in the composer banner visibly did nothing. An action that returns a promise shows a busy state, then its result.
const CLOCK = /Checked \d\d:\d\d:\d\d/;

function deferred() {
  let settle: (value: ActionResult) => void = () => undefined;
  const promise = new Promise<ActionResult>((resolve) => {
    settle = resolve;
  });
  return { promise, settle };
}

const inStack = (onClick: () => Promise<ActionResult>) =>
  render(
    <BannerStackProvider>
      <StackedBanner id="a" variant="warning" text="the status could not be read" action={{ label: 'Retry', onClick }} />
      <BannerStackSlot />
    </BannerStackProvider>,
  );

const alone = (onClick: () => Promise<ActionResult>) => render(<StackedBanner id="a" variant="warning" text="the status could not be read" action={{ label: 'Retry', onClick }} />);

describe.each([
  ['in the banner stack', inStack],
  ['in a banner of its own', alone],
])('a banner action that returns a promise, %s', (_name, mount) => {
  it('is busy while it runs: disabled and aria-busy, and a second click does nothing', async () => {
    const later = deferred();
    let calls = 0;
    mount(() => {
      calls += 1;
      return later.promise;
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    const busy = screen.getByRole('button', { name: /Retry/ });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(busy).toBeDisabled();
    fireEvent.click(busy);
    expect(calls).toBe(1);
    await act(async () => later.settle({ ok: true }));
  });

  it('says it when the check failed again: the time and the new reason, and the button is usable again', async () => {
    const later = deferred();
    mount(() => later.promise);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await act(async () => later.settle({ ok: false, message: 'Registry unreadable. Check the folder' }));
    expect(screen.getByRole('status').textContent).toMatch(new RegExp(`${CLOCK.source}: still failing: Registry unreadable`));
    const again = screen.getByRole('button', { name: 'Retry' });
    expect(again).toBeEnabled();
    expect(again).not.toHaveAttribute('aria-busy');
  });

  it('says it when the check succeeded and the banner is still there, never nothing', async () => {
    const later = deferred();
    mount(() => later.promise);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await act(async () => later.settle({ ok: true }));
    expect(screen.getByRole('status').textContent).toMatch(CLOCK);
    expect(screen.getByRole('status').textContent).not.toMatch(/still failing/);
  });

  it('a rejected promise is a failure with the error text, never silent', async () => {
    mount(() => Promise.reject(new Error('socket closed')));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/still failing: socket closed/);
  });
});
