import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountPage } from './pageHarness.js';

afterEach(() => vi.unstubAllGlobals());

const RULES = 'GET /api/modules/agent-manager/guardrails/sessions/:id/rules';

describe('the real Agents page over the "batch-slow-rules" scenario', () => {
  it('the batch Add bypass dialog says "3 of 6 folders" while three folders are slow, lists what is read, and keeps the button off', async () => {
    const user = userEvent.setup();
    // The harness does not wait for `delayMs`: the held folders (the last three) never answer here, as they do not live.
    const never = new Promise<never>(() => undefined);
    const held = new Set(['4', '5', '6']);
    mountPage('batch-slow-rules', {
      routes: {
        [RULES]: async ({ params }) => {
          const id = params['id'] ?? '';
          const index = Number(id.slice(-2)) + 1;
          if (held.has(String(index))) {
            return never;
          }
          return { body: { ok: true, code: '', sessionId: id, cwd: `/work/slow-${index}`, cwdNote: '', configPath: '', configPresent: false, configError: '', categories: [{ name: 'rm', decision: 'deny', source: 'default', bypassable: true, hardcoded: false }], errorText: '' } };
        },
      },
    });
    await screen.findByText('Slow rules: 1');
    await user.click(screen.getByRole('button', { name: 'Selection mode' }));
    for (let index = 1; index <= 6; index += 1) {
      await user.click(await screen.findByRole('checkbox', { name: `Select Slow rules: ${index}` }));
    }
    await user.click(await screen.findByRole('button', { name: 'Add bypass' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Reading the categories from the plugin: 3 of 6 folders...')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled();
  });
});
