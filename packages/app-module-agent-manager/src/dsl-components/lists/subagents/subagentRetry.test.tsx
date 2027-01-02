import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { stubFetch } from '#dsl-components/owned/testFetch.js';
import { SubagentRows } from './SubagentRows.js';

afterEach(() => vi.unstubAllGlobals());

const failure = (message: string) => ({ status: 500, body: { ok: false, error: { code: 'x', message, hint: 'Check the folder' } } });

describe('SubagentRows: Retry', () => {
  // User feedback 2026-12-06: every button gives feedback.
  it('stays on screen, is busy while it asks again, then says when it checked and the new reason', async () => {
    let attempts = 0;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    stubFetch({
      'GET /sessions/s1/log': async () => {
        attempts += 1;
        if (attempts === 1) {
          return failure('Transcript unreadable');
        }
        await gate;
        return failure('Transcript locked');
      },
    });
    render(<SubagentRows sessionId="s1" />);
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Retry/ })).toHaveAttribute('aria-busy', 'true'));
    release();
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Checked \d\d:\d\d:\d\d: still failing: .*Transcript locked/));
  });
});
