import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { DEFAULT_MARK_PREFS, LOG_MARKS_STORAGE_KEY } from '#dsl-components/logic/log/logMarkPrefs.js';
import { LogMarksSection } from './LogMarksSection.js';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

const saved = () => JSON.parse(window.localStorage.getItem(LOG_MARKS_STORAGE_KEY) ?? 'null');

describe('the Marks section of the log popup', () => {
  it('one row per kind with its switch: your messages and errors are on, the others off', () => {
    render(<LogMarksSection />);
    expect(screen.getByRole('switch', { name: 'Your messages' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Errors' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Agent replies' })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Compactions' })).not.toBeChecked();
  });

  it('a switch is saved at once', async () => {
    const user = userEvent.setup();
    render(<LogMarksSection />);
    await user.click(screen.getByRole('switch', { name: 'Agent replies' }));
    expect(saved().reply).toEqual({ show: true, color: DEFAULT_MARK_PREFS.reply.color });
  });

  it('a colour is picked among the theme hues of the kind and saved', async () => {
    const user = userEvent.setup();
    render(<LogMarksSection />);
    const group = screen.getByRole('radiogroup', { name: 'Colour of errors' });
    expect(within(group).getAllByRole('radio')).toHaveLength(8);
    await user.click(within(group).getByRole('radio', { name: 'Green' }));
    expect(saved().error.color).toBe('green');
    expect(within(group).getByRole('radio', { name: 'Green' })).toBeChecked();
  });

  it('a kind is ONE row: its switch and its colours together, the colour caption only as the accessible name', () => {
    render(<LogMarksSection />);
    const row = screen.getByRole('switch', { name: 'Errors' }).closest('[data-mark-row]');
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByRole('radiogroup', { name: 'Colour of errors' })).toBeInTheDocument();
  });

  it('the colours of a hidden kind stay usable', async () => {
    const user = userEvent.setup();
    render(<LogMarksSection />);
    await user.click(within(screen.getByRole('radiogroup', { name: 'Colour of compactions' })).getByRole('radio', { name: 'Green' }));
    expect(saved().compaction.color).toBe('green');
  });

  it('Reset is disabled at the defaults, and brings them back', async () => {
    const user = userEvent.setup();
    render(<LogMarksSection />);
    const reset = (): HTMLElement => screen.getByRole('button', { name: 'Reset marks' });
    expect(reset()).toBeDisabled();
    await user.click(screen.getByRole('switch', { name: 'Compactions' }));
    expect(reset()).toBeEnabled();
    await user.click(reset());
    expect(screen.getByRole('switch', { name: 'Compactions' })).not.toBeChecked();
    expect(saved()).toEqual(DEFAULT_MARK_PREFS);
  });

  it('says when the saved choices were invalid, with what to do', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    window.localStorage.setItem(LOG_MARKS_STORAGE_KEY, JSON.stringify({ user: { show: true, color: 'magenta' } }));
    render(<LogMarksSection />);
    expect(screen.getByRole('alert')).toHaveTextContent('user.color');
  });
});
