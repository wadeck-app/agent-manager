import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountPage } from './pageHarness.js';

afterEach(() => vi.unstubAllGlobals());

describe('the real Agents page over the "transport-switch" scenario', () => {
  it('"Make default" on hc in the composer picker changes the default and the transport in use', async () => {
    const user = userEvent.setup();
    mountPage('transport-switch');
    await user.click(await screen.findByText('Transport switch'));
    await user.click(await screen.findByRole('button', { name: 'Transport: socket' }));
    const dialog = await screen.findByRole('dialog', { name: 'Transport' });
    expect(await within(dialog).findByRole('button', { name: 'Follow the default (socket)' })).toBeDisabled();
    const hc = (await within(dialog).findAllByRole('listitem')).find((item) => within(item).queryByText('hc') !== null);
    if (hc === undefined) {
      throw new Error('the transport popover has no row for hc');
    }
    await user.click(await within(hc).findByRole('button', { name: 'Make default' }));
    // The session follows the default: the control says hc and the follow line names the new default.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Follow the default (hc)' })).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Transport: hc' })).toBeInTheDocument();
    expect(within(hc).getByRole('button', { name: 'Make default' })).toBeDisabled();
  });
});
