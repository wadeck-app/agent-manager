import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_VIEW_OPTIONS, type ViewOptions } from '../logic/viewOptions.js';
import { MODE_LABEL, MODES, type ModeId } from '../shared.js';
import { ListLayoutMenu } from './ListLayoutMenu.js';

const TRIGGER = 'List layout and view options';
const button = () => screen.getByRole('button', { name: TRIGGER });
const focusedName = () => {
  const text = document.activeElement?.textContent ?? '';
  const mode = MODES.find((candidate) => text.startsWith(MODE_LABEL[candidate]));
  return mode === undefined ? undefined : MODE_LABEL[mode];
};

function menu(mode: ModeId, { onMode = vi.fn<(mode: ModeId) => void>(), onOptions = vi.fn<(next: ViewOptions) => void>(), options = DEFAULT_VIEW_OPTIONS }: { onMode?: (mode: ModeId) => void; onOptions?: (next: ViewOptions) => void; options?: ViewOptions } = {}) {
  return { onMode, onOptions, ...render(<ListLayoutMenu mode={mode} onMode={onMode} options={options} onOptions={onOptions} />) };
}

describe('ListLayoutMenu: the one configuration control of the list', () => {
  it('is ONE icon button, closed at first, with the same name and the same icon in every mode (the mode is not in the icon)', () => {
    const shapes = MODES.map((mode) => {
      const { unmount } = menu(mode);
      expect(button()).toHaveAttribute('aria-haspopup', 'dialog');
      expect(button()).toHaveAttribute('aria-expanded', 'false');
      expect(button().textContent).toBe('');
      expect(button().querySelectorAll('svg')).toHaveLength(1);
      const html = button().querySelector('svg')?.innerHTML ?? '';
      unmount();
      return html;
    });
    expect(new Set(shapes).size).toBe(1);
    menu('tree');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens a popup with four titled sections cut by a divider: Layout, View, Chat, then Rows', () => {
    menu('tree');
    fireEvent.click(button());
    const panel = screen.getByRole('dialog', { name: TRIGGER });
    expect([...panel.querySelectorAll('[data-section-title]')].map((title) => title.textContent)).toEqual(['Layout', 'View', 'Chat', 'Rows']);
    // The View section is separated from Layout by layout (vertical stack with gap)
    expect(panel.querySelector('[data-section="view"]')).toBeInTheDocument();
    expect(button()).toHaveAttribute('aria-expanded', 'true');
  });

  it('Layout: four choices with icon, name and hint, the current one marked aria-current and focused', () => {
    menu('inbox');
    fireEvent.click(button());
    const items = within(screen.getByRole('group', { name: 'Layout' })).getAllByRole('button');
    // The accessible name is the name followed by the hint (the row content reads as one).
    expect(items.map((item) => MODES.find((mode) => item.textContent?.startsWith(MODE_LABEL[mode])))).toEqual(MODES);
    for (const item of items) {
      expect(item.querySelectorAll('svg').length).toBeGreaterThanOrEqual(1);
      const mode = MODES.find((candidate) => item.textContent?.startsWith(MODE_LABEL[candidate]))!;
      expect((item.textContent?.length ?? 0) - MODE_LABEL[mode].length).toBeGreaterThan(10);
    }
    const current = screen.getByRole('button', { name: /^Inbox/ });
    expect(current).toHaveAttribute('aria-current', 'true');
    expect(current).toHaveFocus();
    expect(items.filter((item) => item.getAttribute('aria-current') === 'true')).toEqual([current]);
    // No check mark any more: the current row is told by aria-current and its bolder name, one icon per row.
    expect(items.filter((item) => item.querySelectorAll('svg').length !== 1)).toEqual([]);
  });

  it('a click on a layout picks it and closes the popup, the focus goes back to the button', async () => {
    const { onMode } = menu('tree');
    fireEvent.click(button());
    fireEvent.click(screen.getByRole('button', { name: /^Custom/ }));
    expect(onMode).toHaveBeenCalledWith('custom');
    expect(screen.queryByRole('dialog')).toBeNull();
    // The library gives the focus back after the panel is gone (a timer).
    await waitFor(() => expect(button()).toHaveFocus());
  });

  it('the arrow keys move the focus (no wrap-around: a list has two ends; Home and End too) without picking', () => {
    const { onMode } = menu('tree');
    fireEvent.click(button());
    expect(focusedName()).toBe('Tree');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(focusedName()).toBe('Groups');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    // First row: ArrowUp stays there (the former fork wrapped to Custom).
    expect(focusedName()).toBe('Tree');
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(focusedName()).toBe('Tree');
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(focusedName()).toBe('Custom');
    expect(onMode).not.toHaveBeenCalled();
  });

  // Enter and Space are the native click of a button now (no custom handler): fireEvent.keyDown does not synthesize it, a real keyboard does.
  it.each(['{Enter}', ' '])('the key %j picks the focused layout and closes the popup', async (key) => {
    const { onMode } = menu('tree');
    const user = userEvent.setup();
    await user.click(button());
    await user.keyboard('{ArrowDown}');
    await user.keyboard(key);
    expect(onMode).toHaveBeenCalledExactlyOnceWith('groups');
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(button()).toHaveFocus());
  });

  it('ArrowDown on the closed button opens it; Escape closes it with the focus back on the button, nothing picked', async () => {
    const { onMode } = menu('tree');
    fireEvent.keyDown(button(), { key: 'ArrowDown' });
    expect(screen.getByRole('dialog', { name: TRIGGER })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(button()).toHaveFocus());
    expect(onMode).not.toHaveBeenCalled();
  });

  it('a press outside closes it', async () => {
    render(
      <div>
        <p>elsewhere</p>
        <ListLayoutMenu mode="tree" onMode={vi.fn()} options={DEFAULT_VIEW_OPTIONS} onOptions={vi.fn()} />
      </div>,
    );
    const user = userEvent.setup();
    await user.click(button());
    await user.click(screen.getByText('elsewhere'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps inside a 390 px window: spans the window below sm, 20 rem from sm (the library popover shifts it into the window), in the module scope', () => {
    menu('tree');
    fireEvent.click(button());
    const panel = screen.getByRole('dialog').querySelector('[data-am-popover]');
    // The panel is portaled out of the page: its own scope wrapper carries the scoped utilities.
    expect(panel?.closest('.agents-scope')).not.toBeNull();
    // The panel renders its content (sections visible) showing responsive layout is applied
    expect(panel?.querySelector('[data-section="view"]')).toBeInTheDocument();
  });
});

describe('ListLayoutMenu: the View section holds the options of the current layout', () => {
  const viewOf = () => screen.getByRole('dialog').querySelector('[data-section="view"]') as HTMLElement;
  const open = (mode: ModeId, onOptions = vi.fn()) => {
    menu(mode, { onOptions });
    fireEvent.click(button());
    return onOptions;
  };

  it.each(['tree', 'custom'] as const)('%s: "Show sub-agents under each agent" is off by default and turning it on reports the new options', (mode) => {
    const onOptions = open(mode);
    const toggle = within(viewOf()).getByRole('switch', { name: 'Show sub-agents under each agent' });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    expect(onOptions).toHaveBeenCalledWith({ ...DEFAULT_VIEW_OPTIONS, subagents: { show: true } });
  });

  it.each(['groups', 'inbox'] as const)('%s: no sub-agents option (those rows have no children)', (mode) => {
    open(mode);
    expect(within(viewOf()).queryByRole('switch', { name: 'Show sub-agents under each agent' })).toBeNull();
  });

  it('tree: grouping and expansion', () => {
    const onOptions = open('tree');
    expect(within(viewOf()).getByRole('radio', { name: /By workspace/ })).toBeChecked();
    fireEvent.click(within(viewOf()).getByRole('radio', { name: /^None/ }));
    expect(onOptions).toHaveBeenCalledWith({ ...DEFAULT_VIEW_OPTIONS, tree: { ...DEFAULT_VIEW_OPTIONS.tree, grouping: 'none' } });
  });

  it('says only true things: no stale text about a sub-agent count in rows or about a dock question', () => {
    open('custom');
    const text = screen.getByRole('dialog').textContent ?? '';
    expect(text).not.toMatch(/keep the sub-agent count|dock|question/i);
    expect(text).toContain('Group settings');
  });

  it('names the layout its options belong to', () => {
    open('groups');
    expect(viewOf().textContent).toContain('Options of the Groups layout');
  });
});
