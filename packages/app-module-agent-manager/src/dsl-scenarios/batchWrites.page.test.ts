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
});
