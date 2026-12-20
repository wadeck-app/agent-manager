import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountPage } from './pageHarness.js';

afterEach(() => vi.unstubAllGlobals());

describe('the real Agents page over the "bypass-writes" scenario', () => {
  it('adds a bypass in the Permissions tab and sees it listed, then revokes it and sees it gone', async () => {
    const user = userEvent.setup();
    mountPage('bypass-writes');
    await user.click(await screen.findByText('Bypass: writes'));
    // The rail is collapsed under 1500 px (jsdom is 1024 wide): open it, the panel is the Permissions tab of the selected session.
    await user.click(await screen.findByRole('button', { name: /Show the permissions panel/ }));
    expect(await screen.findByText('clean the build folder')).toBeInTheDocument();
    expect(screen.queryByText('stop the dev server')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Add bypass' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass' });
    await user.type(within(dialog).getByRole('combobox', { name: /Category/ }), 'kill');
    await user.click(await screen.findByRole('option', { name: /^kill:/ }));
    await user.type(within(dialog).getByLabelText(/Reason/), 'stop the dev server');
    await user.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a bypass' })).toBeNull());
    expect(await screen.findByText('stop the dev server')).toBeInTheDocument();
    expect(screen.getByText('clean the build folder')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Revoke the rm bypass' }));
    await user.click(await screen.findByRole('button', { name: 'Confirm revoke' }));
    expect(await screen.findByText(/Revoked the rm bypass/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('clean the build folder')).toBeNull());
    expect(screen.getByText('stop the dev server')).toBeInTheDocument();
  });
});
