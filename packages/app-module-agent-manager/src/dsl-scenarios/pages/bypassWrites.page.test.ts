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
    await user.type(within(dialog).getByRole('combobox', { name: /category/i }), 'kill');
    await user.click(await screen.findByRole('option', { name: /^kill:/ }));
    // The pick is ADDED to the selection (a removable tag) and the sentence names it.
    expect(within(within(dialog).getByRole('group', { name: 'Categories' })).getByText('kill')).toBeInTheDocument();
    expect(within(dialog).getByRole('group', { name: /^Allow kill once in / })).toBeInTheDocument();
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

  it('adds SEVERAL categories with one confirmation: the sentence lists them all, what was granted is listed and the one the plugin held back is told with its fix', async () => {
    const user = userEvent.setup();
    mountPage('bypass-writes');
    await user.click(await screen.findByText('Bypass: writes'));
    // The rail stays open from the earlier test (kept in the browser storage of the page): open it only when it is closed.
    await waitFor(() => expect(screen.queryByRole('button', { name: /Show the permissions panel/ }) ?? screen.queryByText('clean the build folder')).not.toBeNull());
    const show = screen.queryByRole('button', { name: /Show the permissions panel/ });
    if (show !== null) {
      await user.click(show);
    }
    await screen.findByText('clean the build folder');

    await user.click(screen.getByRole('button', { name: 'Add bypass' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass' });
    await user.click(within(dialog).getByRole('button', { name: 'kill' }));
    await user.click(within(dialog).getByRole('button', { name: 'git-commit-push' }));
    expect(within(dialog).getByRole('group', { name: /^Allow kill, git-commit-push once in / })).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Reason/), 'stop the dev server');
    await user.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a bypass' })).toBeNull());
    expect(await screen.findByText(/Added a kill bypass for one use/)).toBeInTheDocument();
    expect(screen.getByText(/Not granted: git-commit-push: The plugin refuses new bypasses for this session for a moment/)).toBeInTheDocument();
    expect(await screen.findByText('stop the dev server')).toBeInTheDocument();
  });

  it('when NO category was granted the dialog stays open with one line per category and the choices as they were', async () => {
    const user = userEvent.setup();
    mountPage('bypass-writes');
    await user.click(await screen.findByText('Bypass: writes'));
    // The rail stays open from the earlier test (kept in the browser storage of the page): open it only when it is closed.
    await waitFor(() => expect(screen.queryByRole('button', { name: /Show the permissions panel/ }) ?? screen.queryByText('clean the build folder')).not.toBeNull());
    const show = screen.queryByRole('button', { name: /Show the permissions panel/ });
    if (show !== null) {
      await user.click(show);
    }
    await screen.findByText('clean the build folder');

    await user.click(screen.getByRole('button', { name: 'Add bypass' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass' });
    await user.click(within(dialog).getByRole('button', { name: 'git-commit-push' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    const lines = await within(dialog).findByRole('list', { name: 'Not granted' });
    expect(within(lines).getByText(/^git-commit-push: The plugin refuses new bypasses/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'git-commit-push' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled();
  });
});
