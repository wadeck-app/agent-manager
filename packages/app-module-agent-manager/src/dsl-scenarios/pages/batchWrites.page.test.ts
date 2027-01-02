import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountPage } from './pageHarness.js';

afterEach(() => vi.unstubAllGlobals());

describe('the real Agents page over the "batch-writes" scenario', () => {
  it('sends one message to two selected sessions and lists the answer of each', async () => {
    const user = userEvent.setup();
    mountPage('batch-writes');
    await screen.findByText('Batch: alpha');
    await user.click(screen.getByRole('button', { name: 'Selection mode' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Select Batch: alpha' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Select Batch: beta (queued)' }));
    await user.click(await screen.findByRole('button', { name: 'Send a message...' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(await within(dialog).findByLabelText('Message'), 'please stop');
    await user.click(within(dialog).getByRole('button', { name: 'Send to 2' }));
    // The summary and the line of each recipient: alpha is sent, beta is queued (the scenario's answers for those two sessions).
    expect(await within(dialog).findByText('1 sent, 1 queued')).toBeInTheDocument();
    expect(within(dialog).getByText('Batch: alpha')).toBeInTheDocument();
    expect(within(dialog).getByText('Sent')).toBeInTheDocument();
    expect(within(dialog).getByText('Batch: beta (queued)')).toBeInTheDocument();
    expect(within(dialog).getByText('Queued')).toBeInTheDocument();
  });

  it('adds SEVERAL categories to two selected sessions with one confirmation: one line per pair that went wrong, the others behind the granted list', async () => {
    const user = userEvent.setup();
    mountPage('batch-writes');
    await screen.findByText('Batch: alpha');
    await user.click(screen.getByRole('button', { name: 'Selection mode' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Select Batch: alpha' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Select Batch: gamma (refuses)' }));
    await user.click(await screen.findByRole('button', { name: 'Add bypass' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass to 2 sessions' });
    await user.click(await within(dialog).findByRole('button', { name: 'kill' }));
    await user.click(within(dialog).getByRole('button', { name: 'rm' }));
    expect(within(dialog).getByRole('group', { name: 'Allow kill, rm once in 2 sessions' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    // alpha is granted both categories, gamma refuses both (the scenario's answers for those sessions).
    expect(await within(dialog).findByText('2 bypasses granted, 2 refused')).toBeInTheDocument();
    const lines = within(within(dialog).getByRole('list', { name: 'Results' })).getAllByRole('listitem');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toHaveTextContent(/^Batch: gamma \(refuses\) \(kill, rm\): Refused:/);
  });

  it('shows ONE line per session and outcome for 3 categories: the reason is said once, not once per category', async () => {
    const user = userEvent.setup();
    mountPage('batch-writes');
    await screen.findByText('Batch: alpha');
    await user.click(screen.getByRole('button', { name: 'Selection mode' }));
    for (const name of ['alpha', 'beta (queued)', 'gamma (refuses)', 'delta (fails)']) {
      await user.click(await screen.findByRole('checkbox', { name: `Select Batch: ${name}` }));
    }
    await user.click(await screen.findByRole('button', { name: 'Add bypass' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass to 4 sessions' });
    for (const name of ['kill', 'rm', 'git-commit-push']) {
      await user.click(await within(dialog).findByRole('button', { name }));
    }
    await user.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await within(dialog).findByText(/bypasses granted/);
    const list = within(dialog).getByRole('list', { name: 'Results' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getAllByText(/do not let a bypass lift/)).toHaveLength(1);
    expect(within(list).getAllByText(/did not answer/)).toHaveLength(1);
  });
});
