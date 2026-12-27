import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionIdChip } from './chips/SessionIdChip.js';

const ID = '12345678-aaaa-4bbb-8ccc-1234567890ab';

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'clipboard');
});

// The copy buttons of the module are the dsl-ui CopyButton: these are the three outcomes the user must always see.
describe('the feedback of a copy button', () => {
  it('says Copied after a successful copy of exactly the text', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<SessionIdChip sessionId={ID} name="n" />);
    await userEvent.click(screen.getByRole('button', { name: 'Copy the session id' }));
    expect(writeText).toHaveBeenCalledWith(ID);
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('shows the reason in an alert when the clipboard refuses, never a silent no-op', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const writeText = vi.fn(() => Promise.reject(new Error('permission denied by the browser')));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<SessionIdChip sessionId={ID} name="n" />);
    await userEvent.click(screen.getByRole('button', { name: 'Copy the session id' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Copy failed: permission denied by the browser');
  });

  it('says why when the page has no clipboard at all', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    render(<SessionIdChip sessionId={ID} name="n" />);
    await userEvent.click(screen.getByRole('button', { name: 'Copy the session id' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/Copy failed: .*https or localhost/));
  });
});
