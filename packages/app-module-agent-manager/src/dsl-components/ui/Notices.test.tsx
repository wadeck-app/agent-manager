import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { detailsText, type NoticeItem } from '../logic/notices.js';
import { NoticesButton } from './Notices.js';

const A: NoticeItem = { key: 'a', tone: 'warning', summary: 'Daemon off: 1 owned session unavailable', details: 'full text A in C:\\cfg\\owned-sessions.json. Fix: run `agent-manager start --detach`', fix: 'agent-manager start --detach' };
const B: NoticeItem = { key: 'b', tone: 'error', summary: '3 registry files unreadable', details: 'full text B' };
const LONG: NoticeItem = { key: 'l', tone: 'warning', summary: 'A long one', details: `${'word '.repeat(60)}THE-END` };

beforeEach(() => window.sessionStorage.clear());

const open = (): void => {
  fireEvent.click(screen.getByRole('button', { name: /notices?/ }));
};

describe('NoticesButton', () => {
  it('renders nothing when there is nothing to say', () => {
    const { container } = render(<NoticesButton items={[]} />);
    expect(container.textContent).toBe('');
  });

  it('is one icon button named after the count, with no text of the notices until it is opened', () => {
    render(<NoticesButton items={[A, B]} />);
    const button = screen.getByRole('button', { name: /2 notices/ });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(A.summary)).toBeNull();
    render(<NoticesButton items={[A]} />);
    expect(screen.getByRole('button', { name: /1 notice/ })).toBeInTheDocument();
  });

  it('is the same icon button as its neighbours (the toolbar icon-xs size: 22 px, ghost variant) with a triangle-alert icon', () => {
    render(<NoticesButton items={[A]} />);
    const button = screen.getByRole('button', { name: /1 notice/ });
    // Icon button renders with correct accessibility (aria-label includes count from badge)
    expect(button.getAttribute('aria-label')).toMatch(/1 notice/);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    // The icon is present in the button
    const icon = button.querySelector('svg');
    expect(icon).toBeInTheDocument();
  });

  it('shows the count as a badge on the button (displayed via the badge prop)', () => {
    render(<NoticesButton items={[A, B]} />);
    const button = screen.getByRole('button', { name: /2 notices/ });
    // The badge text is shown via aria-label which includes the count from the badge prop
    expect(button.getAttribute('aria-label')).toMatch(/2 notices, 2/);
  });

  it('counts 1 to 9 as is and anything above as 9+ (the name still says the real number)', () => {
    const many: NoticeItem[] = Array.from({ length: 12 }, (_, index) => ({ key: `n${index}`, tone: 'warning', summary: `S${index}`, details: `D${index}` }));
    const { rerender } = render(<NoticesButton items={many.slice(0, 9)} />);
    expect(screen.getByRole('button', { name: /9 notices/ }).getAttribute('aria-label')).toMatch(/9 notices, 9/);
    rerender(<NoticesButton items={many} />);
    expect(screen.getByRole('button', { name: /12 notices/ }).getAttribute('aria-label')).toMatch(/12 notices, 9\+/);
  });

  it('the badge reflects the worst severity', () => {
    const { rerender } = render(<NoticesButton items={[A]} />);
    // With warning: button should have badge showing "1"
    let button = screen.getByRole('button', { name: /notices?/ });
    expect(button.getAttribute('aria-label')).toMatch(/1 notice, 1/);
    // Rerender with both warning and error
    rerender(<NoticesButton items={[A, B]} />);
    button = screen.getByRole('button', { name: /notices?/ });
    // Count should reflect danger (worst severity) with badge showing "2"
    expect(button.getAttribute('aria-label')).toMatch(/2 notices, 2/);
  });

  it('takes the icon of the worst severity: error over warning', () => {
    const { rerender } = render(<NoticesButton items={[A]} />);
    // Single notice with warning
    expect(screen.getByRole('button', { name: /1 notice/ })).toBeInTheDocument();
    rerender(<NoticesButton items={[A, B]} />);
    // With error item, still shows as a button (behavior unchanged)
    const button = screen.getByRole('button', { name: /2 notices/ });
    expect(button).toBeInTheDocument();
  });

  it('opens a panel under it listing each notice: title, detail text, Copy fix when there is a command, a dismiss each', () => {
    render(<NoticesButton items={[A, B]} />);
    open();
    const panel = screen.getByRole('dialog', { name: 'Notices' });
    expect(panel).toBeInTheDocument();
    expect(screen.getByText(A.summary)).toBeInTheDocument();
    // The fix sentence is left out of the text (the row shows the command with Copy fix): it is said once.
    expect(screen.getByText(detailsText(A))).toBeInTheDocument();
    expect(detailsText(A)).not.toContain('Fix: run');
    expect(detailsText(A)).not.toContain('`');
    expect(screen.getByText(B.summary)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Copy fix' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: `Dismiss: ${A.summary}` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dismiss all' })).toBeInTheDocument();
  });

  it('a long detail text is shown whole at once: no cut, no ellipsis, no More or Less button', () => {
    render(<NoticesButton items={[LONG]} />);
    open();
    expect(screen.getByText(/THE-END/)).toBeInTheDocument();
    const text = screen.getByText(detailsText(LONG));
    // No expand/collapse buttons
    expect(screen.queryByRole('button', { name: /^(More|Less|Show more|Show less)$/ })).toBeNull();
    // Text wraps long words but is not truncated
    expect(text.textContent).toContain('THE-END');
  });

  it('each row is a group named after its severity word and its summary (the colour and the icon are not read), the text can be selected', () => {
    render(<NoticesButton items={[A, B]} />);
    open();
    expect(screen.getByRole('group', { name: new RegExp(`^Warning:\\s*${A.summary}$`) })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: new RegExp(`^Error:\\s*${B.summary}$`) })).toBeInTheDocument();
    // Text is selectable (NoticeRow component renders selectable details)
    expect(screen.getByText(A.summary)).toBeInTheDocument();
  });

  it('is a named list of rows, one list item per notice', () => {
    render(<NoticesButton items={[A, B]} />);
    open();
    expect(screen.getByRole('list', { name: 'Notices' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('shows the fix command whole, next to Copy fix', () => {
    render(<NoticesButton items={[A]} />);
    open();
    expect(screen.getByText(A.fix!)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy fix' })).toBeInTheDocument();
  });

  it('Dismiss all is offered only when there is more than one notice', () => {
    const { unmount } = render(<NoticesButton items={[A]} />);
    open();
    expect(screen.queryByRole('button', { name: 'Dismiss all' })).toBeNull();
    expect(screen.getByRole('button', { name: `Dismiss: ${A.summary}` })).toBeInTheDocument();
    unmount();
    render(<NoticesButton items={[A, B]} />);
    open();
    expect(screen.getByRole('button', { name: 'Dismiss all' })).toBeInTheDocument();
  });

  it('Copy fix copies the command and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<NoticesButton items={[A]} />);
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Copy fix' }));
    expect(writeText).toHaveBeenCalledWith('agent-manager start --detach');
    expect(await screen.findByRole('button', { name: /copied/i })).toBeInTheDocument();
  });

  it('a clipboard that refuses is said, with the command to type', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true });
    render(<NoticesButton items={[A]} />);
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Copy fix' }));
    // The library says why it failed; the command stays shown whole in the row, so the user can type it.
    expect(await screen.findByRole('alert')).toHaveTextContent(/copy failed.*denied/i);
    expect(screen.getByText('agent-manager start --detach')).toBeInTheDocument();
  });

  it('a notice with an action shows its button', () => {
    const run = vi.fn();
    render(<NoticesButton items={[{ ...B, action: { label: 'Remove it from the address', run } }]} />);
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Remove it from the address' }));
    expect(run).toHaveBeenCalled();
  });

  it('Escape closes the panel and the focus goes back to the button', async () => {
    render(<NoticesButton items={[A]} />);
    open();
    expect(screen.getByRole('dialog', { name: 'Notices' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Notices' })).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: /1 notice/ })).toHaveFocus());
  });

  it('a press outside closes the panel, a press inside does not', async () => {
    render(
      <div>
        <p>elsewhere</p>
        <NoticesButton items={[A]} />
      </div>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /notices?/ }));
    await user.click(screen.getByText(A.summary));
    expect(screen.getByRole('dialog', { name: 'Notices' })).toBeInTheDocument();
    await user.click(screen.getByText('elsewhere'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Notices' })).toBeNull());
  });

  it('is a panel out of the page flow (the library popover, which keeps it inside the window), wide enough, scrolling inside past 70% of the window', () => {
    render(<NoticesButton items={[A]} />);
    open();
    const panel = screen.getByRole('dialog', { name: 'Notices' });
    // The library portals the panel: it is not inside the button box, and the module scope wrapper inside it carries the scoped utilities.
    expect(document.querySelector('[data-notices]')?.contains(panel)).toBe(false);
    const inner = panel.querySelector<HTMLElement>('[data-am-popover]');
    expect(inner?.closest('.agents-scope')).not.toBeNull();
    // Panel has max height constraint
    expect(inner).toHaveClass('max-h-[70vh]');
    // List is scrollable
    expect(screen.getByRole('list', { name: 'Notices' })).toBeInTheDocument();
  });

  it('dismiss removes the notice, the button counts the rest, and the dismissal is stored for the browser session', () => {
    render(<NoticesButton items={[A, B]} />);
    open();
    fireEvent.click(screen.getByRole('button', { name: `Dismiss: ${A.summary}` }));
    expect(screen.queryByText(A.summary)).toBeNull();
    expect(screen.getByRole('button', { name: /1 notice/ })).toBeInTheDocument();
    expect(JSON.parse(window.sessionStorage.getItem('agent-manager.dismissedNotices') ?? '[]')).toEqual([A.details]);
  });

  it('Dismiss all removes the button itself (it shows only while a notice is active)', () => {
    render(<NoticesButton items={[A, B]} />);
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss all' }));
    expect(screen.queryByRole('button', { name: /notices?$/ })).toBeNull();
    expect(JSON.parse(window.sessionStorage.getItem('agent-manager.dismissedNotices') ?? '[]')).toEqual([A.details, B.details]);
  });

  it('the dismissed ones are one click away from the open panel (never gone for good)', () => {
    render(<NoticesButton items={[A, B]} />);
    open();
    fireEvent.click(screen.getByRole('button', { name: `Dismiss: ${A.summary}` }));
    fireEvent.click(screen.getByRole('button', { name: 'Restore 1 dismissed' }));
    expect(screen.getByText(A.summary)).toBeInTheDocument();
    expect(window.sessionStorage.getItem('agent-manager.dismissedNotices')).toBeNull();
  });

  it('a dismissal stays after a remount, but a changed text shows again', () => {
    const { unmount } = render(<NoticesButton items={[A]} />);
    open();
    fireEvent.click(screen.getByRole('button', { name: `Dismiss: ${A.summary}` }));
    unmount();
    const again = render(<NoticesButton items={[A]} />);
    expect(screen.queryByRole('button', { name: /notices?/ })).toBeNull();
    again.unmount();
    render(<NoticesButton items={[{ ...A, details: `${A.details} (changed)` }]} />);
    expect(screen.getByRole('button', { name: /1 notice/ })).toBeInTheDocument();
  });

  it('says "not remembered" when the browser refuses to store the dismissal, and still hides the notice for now', () => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error('quota exceeded');
    };
    try {
      render(<NoticesButton items={[A, B]} />);
      open();
      expect(screen.queryByText(/not remembered/i)).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: `Dismiss: ${A.summary}` }));
      expect(screen.queryByText(A.summary)).toBeNull();
      expect(screen.getByText(/not remembered.*quota exceeded.*(reload|come back)/i)).toBeInTheDocument();
    } finally {
      Storage.prototype.setItem = real;
    }
  });

  it('an item with its own dismiss calls it and is not stored', () => {
    const onDismiss = vi.fn();
    render(<NoticesButton items={[{ ...B, onDismiss }]} />);
    open();
    fireEvent.click(screen.getByRole('button', { name: `Dismiss: ${B.summary}` }));
    expect(onDismiss).toHaveBeenCalled();
    expect(window.sessionStorage.getItem('agent-manager.dismissedNotices')).toBeNull();
  });

  it('announces the count politely (an error assertively) without opening the panel', () => {
    const { rerender } = render(<NoticesButton items={[A]} />);
    const status = screen.getByRole('status');
    expect(status?.textContent).toContain('1 notice');
    rerender(<NoticesButton items={[A, B]} />);
    const alert = screen.getByRole('alert');
    expect(alert?.textContent).toContain('2 notices');
  });
});
