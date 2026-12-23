import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountPage } from './pageHarness.js';

const ONE = '00000000-0000-4000-8000-000000000300';

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('the real Agents page over the "batch-bypass-link" scenario: the batch Add bypass dialog is a link', () => {
  it('a link reopens the dialog with its sessions, categories and duration, with no selection', async () => {
    mountPage('batch-bypass-link', { search: `?bypass=${ONE}.00000000-0000-4000-8000-000000000301&bcat=rm,kill&bdur=30m` });
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass to 2 sessions' });
    expect(await within(dialog).findByRole('group', { name: 'Allow rm, kill for 30 min in 2 sessions' })).toBeInTheDocument();
    expect(within(dialog).getByRole('radio', { name: '30 min' })).toBeChecked();
  });

  it('a link that names a session that does not exist any more says so and keeps the others', async () => {
    mountPage('batch-bypass-link', { search: `?bypass=${ONE}.deadbeef&bcat=rm&bdur=4h` });
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass to 1 session' });
    expect(within(dialog).getByText('1 session of the link does not exist any more (deadbeef): it is left out.')).toBeInTheDocument();
  });

  it('only unknown sessions: a dialog for 0 sessions with the warning and the button off, never a silent page', async () => {
    mountPage('batch-bypass-link', { search: '?bypass=deadbeef' });
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass to 0 sessions' });
    expect(within(dialog).getByText(/does not exist any more \(deadbeef\)/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled();
  });

  it('the batch bar writes the link, the choices follow, Cancel removes every parameter', async () => {
    const user = userEvent.setup();
    const page = mountPage('batch-bypass-link', {});
    await screen.findByText('Link: 1');
    await user.click(screen.getByRole('button', { name: 'Selection mode' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Select Link: 1' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Select Link: 3' }));
    await user.click(await screen.findByRole('button', { name: 'Add bypass' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass to 2 sessions' });
    expect(new URLSearchParams(page.search()).get('bypass')?.split('.')).toHaveLength(2);
    await within(dialog).findByRole('combobox', { name: /category/i });
    await user.click(within(dialog).getByRole('button', { name: 'kill' }));
    await user.click(within(dialog).getByRole('radio', { name: '10 min' }));
    await waitFor(() => expect(new URLSearchParams(page.search()).get('bcat')).toBe('kill'));
    expect(new URLSearchParams(page.search()).get('bdur')).toBe('10m');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const params = new URLSearchParams(page.search());
    expect([params.has('bypass'), params.has('bcat'), params.has('bdur')]).toEqual([false, false, false]);
  });
});
