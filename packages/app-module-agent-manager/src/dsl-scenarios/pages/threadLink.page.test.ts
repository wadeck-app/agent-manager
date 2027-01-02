import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountPage } from './pageHarness.js';

const SESSION = '00000000-0000-4000-8000-000000000072';
const MESSAGE = 'u-thread-link-1';
const OPEN = `?session=${SESSION}&thread=${MESSAGE}`;

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const dialog = (): Promise<HTMLElement> => screen.findByRole('dialog', { name: 'Start a side thread' });

describe('the Thread dialog is a link (?thread=<message id>)', () => {
  it('a reload of the address reopens the dialog on that message', async () => {
    mountPage('thread-link', { search: OPEN });
    const found = await dialog();
    expect(within(found).getByText('Review the migration plan')).toBeInTheDocument();
    expect(within(found).getByLabelText('Name')).toHaveValue('thread: Review the migration plan');
  });

  it('the thread button of a message writes the parameter, Cancel removes it and keeps the session', async () => {
    const user = userEvent.setup();
    const page = mountPage('thread-link', { search: `?session=${SESSION}` });
    await screen.findByText('Review the migration plan');
    await user.click((await screen.findAllByRole('button', { name: 'Thread' }))[0]!);
    const found = await dialog();
    expect(new URLSearchParams(page.search()).get('thread')).toBe(MESSAGE);
    await user.click(within(found).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Start a side thread' })).toBeNull());
    const params = new URLSearchParams(page.search());
    expect(params.has('thread')).toBe(false);
    expect(params.get('session')).toBe(SESSION);
  });

  it('a message the log does not hold says so with the fix and a Close that removes the parameter, never a silent page', async () => {
    const user = userEvent.setup();
    const page = mountPage('thread-link', { search: `?session=${SESSION}&thread=unknown-message` });
    const note = await screen.findByText(/unknown-message/);
    expect(note).toHaveTextContent(/not in the log/);
    expect(screen.queryByRole('dialog', { name: 'Start a side thread' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Close this link' }));
    await waitFor(() => expect(new URLSearchParams(page.search()).has('thread')).toBe(false));
    expect(screen.queryByText(/unknown-message/)).toBeNull();
  });

  it('a link to an assistant message opens the dialog on its text', async () => {
    mountPage('thread-link', { search: `?session=${SESSION}&thread=u-thread-link-2` });
    const found = await dialog();
    expect(within(found).getByText('I will list the risks first.')).toBeInTheDocument();
  });

  it('daemon down: one compact line with its action, no orange block, Start thread off', async () => {
    mountPage('thread-link-daemon-down', { search: OPEN });
    const found = await dialog();
    expect(await within(found).findByText(/daemon is not running/)).toBeInTheDocument();
    expect(within(found).getByRole('button', { name: 'Start the daemon' })).toBeInTheDocument();
    expect(within(found).queryByText(/this page notices within 5 seconds/)).toBeNull();
    expect(within(found).queryByRole('alert')).toBeNull();
    expect(within(found).getByRole('button', { name: 'Start thread' })).toBeDisabled();
  });

  it('daemon up: the purpose is one short line and Start thread works', async () => {
    mountPage('thread-link', { search: OPEN });
    const found = await dialog();
    expect(within(found).queryByText(/The original is not changed/)).toBeNull();
    expect(within(found).queryByText(/daemon is not running/)).toBeNull();
    await waitFor(() => expect(within(found).getByRole('button', { name: 'Start thread' })).toBeEnabled());
  });
});
