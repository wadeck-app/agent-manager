import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AppDialog } from './AppDialog.js';

function Host({ busy = false, onClose }: { busy?: boolean; onClose: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open it
      </button>
      {open ? (
        <AppDialog
          title="Sample"
          dismissible={!busy}
          onClose={() => {
            onClose();
            setOpen(false);
          }}
        >
          <input aria-label="Field" />
        </AppDialog>
      ) : null}
      <button type="button" onClick={() => setOpen(false)}>
        Unmount it
      </button>
    </div>
  );
}

describe('AppDialog', () => {
  it('renders actions in their own footer outside the scrolling body, and a submit button with form submits the form', async () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <AppDialog title="Sample" onClose={() => undefined} actions={<button type="submit" form="sample-form">Save it</button>}>
        <form id="sample-form" onSubmit={onSubmit}>
          <input aria-label="Field" />
        </form>
      </AppDialog>,
    );
    const save = screen.getByRole('button', { name: 'Save it' });
    const body = screen.getByLabelText('Field').closest('.overflow-y-auto');
    expect(body).not.toBeNull();
    expect(body?.contains(save)).toBe(false);
    expect(screen.getByRole('dialog').contains(save)).toBe(true);
    await userEvent.click(save);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('is named by its title and renders its children in the dialog', () => {
    render(
      <AppDialog title="Sample" onClose={() => undefined}>
        <input aria-label="Field" />
      </AppDialog>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Sample' });
    expect(within(dialog).getByLabelText('Field')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close dialog' })).toBeEnabled();
  });

  it('Escape and the close button close it', () => {
    const onClose = vi.fn();
    render(
      <AppDialog title="Sample" onClose={onClose}>
        <input aria-label="Field" />
      </AppDialog>,
    );
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('busy lock: Escape does nothing and the close button is disabled', () => {
    const onClose = vi.fn();
    render(
      <AppDialog title="Sample" dismissible={false} onClose={onClose}>
        <input aria-label="Field" />
      </AppDialog>,
    );
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Close dialog' })).toBeDisabled();
  });

  it('gives the focus back to the opener when the caller stops rendering it, even without a close', async () => {
    render(<Host onClose={() => undefined} />);
    const opener = screen.getByRole('button', { name: 'Open it' });
    opener.focus();
    fireEvent.click(opener);
    await screen.findByRole('dialog');
    // Moves the focus into the dialog, then unmounts it from outside (a click handler elsewhere).
    await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));
    // hidden: true, because the dialog of dsl-ui 498+ (Radix) makes the page behind it inert for the accessibility tree while it is open.
    fireEvent.click(screen.getByRole('button', { name: 'Unmount it', hidden: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});
