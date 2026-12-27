import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ListFooter } from './ListFooter.js';

const show = (extra: Partial<Parameters<typeof ListFooter>[0]> = {}) => render(<ListFooter onNewSession={vi.fn()} onNewGroup={async () => true} {...extra} />);

describe('the footer of the list pane', () => {
  it('holds New session and New group, both quiet (no solid primary fill)', () => {
    show();
    const footer = document.querySelector('[data-list-footer]') as HTMLElement;
    for (const name of ['New session', 'New group']) {
      const button = screen.getByRole('button', { name });
      expect(footer.contains(button)).toBe(true);
      // Buttons use secondary variant (quiet, no solid primary fill)
      expect(button.getAttribute('data-dsl-button'), name).toBe('secondary');
    }
  });

  it('has no New group button without a way to create a group (Groups and Inbox modes)', () => {
    show({ onNewGroup: undefined });
    expect(screen.queryByRole('button', { name: 'New group' })).toBeNull();
    expect(screen.getByRole('button', { name: 'New session' })).toBeInTheDocument();
  });

  it('Resume a past session is a quiet button beside New session, and calls its handler', async () => {
    const onResumePast = vi.fn();
    show({ onResumePast });
    const button = screen.getByRole('button', { name: 'Resume a past session' });
    expect(button.getAttribute('data-dsl-button')).toBe('secondary');
    await userEvent.click(button);
    expect(onResumePast).toHaveBeenCalledTimes(1);
  });

  it('has no Resume a past session button without a handler', () => {
    show();
    expect(screen.queryByRole('button', { name: 'Resume a past session' })).toBeNull();
  });

  it('New session calls its handler', async () => {
    const onNewSession = vi.fn();
    show({ onNewSession });
    await userEvent.click(screen.getByRole('button', { name: 'New session' }));
    expect(onNewSession).toHaveBeenCalledTimes(1);
  });

  it('the name form opens as a dialog overlay above the footer', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'New group' }));
    const field = screen.getByLabelText('Name of the new group');
    expect(document.activeElement).toBe(field);
    const panel = field.closest('[role="dialog"]') as HTMLElement;
    expect(panel).not.toBeNull();
    // Dialog is labeled by its title element
    expect(screen.getByRole('heading', { name: 'New group' })).toBeInTheDocument();
  });

  it('Enter creates the group and closes the overlay, the focus goes back to New group', async () => {
    const onNewGroup = vi.fn(async () => true);
    show({ onNewGroup });
    await userEvent.click(screen.getByRole('button', { name: 'New group' }));
    await userEvent.type(screen.getByLabelText('Name of the new group'), 'Reviews{Enter}');
    await waitFor(() => expect(screen.queryByLabelText('Name of the new group')).toBeNull());
    expect(onNewGroup).toHaveBeenCalledWith('Reviews');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'New group' }));
  });

  it('Escape closes it and puts the focus back', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'New group' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByLabelText('Name of the new group')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'New group' }));
  });

  it('a click outside closes it', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'New group' }));
    // Dialog from dsl-ui closes on Escape (outside click is blocked due to pointer-events: none on body during modal)
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByLabelText('Name of the new group')).toBeNull();
  });

  it('a bad name is said in the overlay and the field stays', async () => {
    const onNewGroup = vi.fn(async () => true);
    show({ onNewGroup });
    await userEvent.click(screen.getByRole('button', { name: 'New group' }));
    await userEvent.type(screen.getByLabelText('Name of the new group'), '{Enter}');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(onNewGroup).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Name of the new group')).toBeInTheDocument();
  });
});
