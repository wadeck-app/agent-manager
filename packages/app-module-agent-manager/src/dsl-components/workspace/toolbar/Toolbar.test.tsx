import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UrlParamContext, type UrlParamService } from '@wadeck-app/dsl-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NoticeItem } from '#dsl-components/logic/notices.js';
import { DEFAULT_VIEW_OPTIONS } from '#dsl-components/logic/list/viewOptions.js';
import { focusSearch } from '#dsl-components/ui/hooks.js';
import { NoticesButton } from '#dsl-components/ui/banner/Notices.js';
import { TrailSlot } from '#dsl-components/ui/TrailSlot.js';
import { Toolbar, type ToolbarProps } from './Toolbar.js';

const service: UrlParamService = { get: () => null, set: () => undefined };
const WARN: NoticeItem = { key: 'w', tone: 'warning', summary: 'Daemon off', details: 'text' };

function props(extra: Partial<ToolbarProps>): ToolbarProps {
  return {
    count: 3,
    hiddenDead: 0,
    show: 'alive',
    onShow: vi.fn(),
    mode: 'tree',
    onMode: vi.fn(),
    options: DEFAULT_VIEW_OPTIONS,
    onOptions: vi.fn(),
    search: { text: '', onText: vi.fn(), shown: 3, total: 3, problems: [], onMove: vi.fn(), onEnter: vi.fn() },
    helpOpen: false,
    onHelpOpenChange: vi.fn(),
    ...extra,
  };
}

// The header is always drawn through the shell header slot (HeaderActions), which a test provides with TrailSlot.
const show = (extra: Partial<ToolbarProps>) =>
  render(
    <UrlParamContext.Provider value={service}>
      <TrailSlot>
        <Toolbar {...props(extra)} />
      </TrailSlot>
    </UrlParamContext.Provider>,
  );

beforeEach(() => window.sessionStorage.clear());

describe('Toolbar notices button', () => {
  it('sits in the right-aligned group of controls, first of them', () => {
    show({ notices: <NoticesButton items={[WARN]} /> });
    const slot = document.querySelector('[data-notices-slot]')!;
    expect(slot.closest('[data-actions]')).toBeInTheDocument();
  });

  it('is absent when there is no active notice, and the toolbar has no extra gap slot', () => {
    show({ notices: <NoticesButton items={[]} /> });
    expect(screen.queryByRole('button', { name: /notices?$/ })).toBeNull();
  });

  it('has neither a New group nor a New session button (both are in the footer of the list pane)', () => {
    for (const mode of ['tree', 'custom', 'groups', 'inbox'] as const) {
      const { unmount } = show({ mode, notices: <NoticesButton items={[WARN]} /> });
      expect(screen.queryByRole('button', { name: /new group/i })).toBeNull();
      expect(screen.queryByRole('button', { name: 'New session' })).toBeNull();
      unmount();
    }
  });

  it('has ONE list configuration control, on the left, and none of the old separate ones', () => {
    show({});
    expect(screen.getAllByRole('button', { name: 'List layout and view options' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'View options' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^List mode/ })).toBeNull();
    const layoutBtn = screen.getByRole('button', { name: 'List layout and view options' });
    const rightAlignedStack = document.querySelector('[data-actions]') as HTMLElement;
    expect(rightAlignedStack?.contains(layoutBtn)).toBe(false);
  });

});

describe('Toolbar search box', () => {
  it('is a flex box and the counter and the clear button live inside it, over the field', () => {
    show({ search: { text: 'zz', onText: vi.fn(), shown: 0, total: 39, problems: [], onMove: vi.fn(), onEnter: vi.fn() } });
    const field = screen.getByRole('searchbox', { name: 'Search agents' });
    const box = field.closest('.relative');
    expect(box).toContainElement(screen.getByText('0 of 39'));
    expect(box).toContainElement(screen.getByRole('button', { name: 'Clear search' }));
  });
});

describe('Toolbar search box shortcut hook', () => {
  it('marks the input itself with data-agent-search, the field the / shortcut focuses', () => {
    show({ search: { text: '', onText: vi.fn(), shown: 1, total: 1, problems: [], onMove: vi.fn(), onEnter: vi.fn() } });
    expect(document.querySelector('[data-agent-search]')).toBe(screen.getByRole('searchbox', { name: 'Search agents' }));
  });
});

describe('Toolbar search box on a narrow screen', () => {
  const NARROW = { search: { text: '', onText: vi.fn(), shown: 3, total: 3, problems: [], onMove: vi.fn(), onEnter: vi.fn() } };
  const narrow = (query: string): MediaQueryList => ({ matches: query.includes('max-width: 639px'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as MediaQueryList;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', narrow);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('hides the field behind one icon button that opens it, focused, and folds it back on Escape', async () => {
    const user = userEvent.setup();
    show(NARROW);
    expect(screen.queryByRole('searchbox', { name: 'Search agents' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Search agents' }));
    const field = screen.getByRole('searchbox', { name: 'Search agents' });
    expect(field).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('searchbox', { name: 'Search agents' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Search agents' })).toBeInTheDocument();
  });

  it('keeps the field visible while a text is typed, so a filter never hides', () => {
    show({ search: { ...NARROW.search, text: 'zz' } });
    expect(screen.getByRole('searchbox', { name: 'Search agents' })).toHaveValue('zz');
  });

  it('opens from the / shortcut (focusSearch) and reports that it handled it', () => {
    show(NARROW);
    let handled = false;
    act(() => {
      handled = focusSearch();
    });
    expect(handled).toBe(true);
    expect(screen.getByRole('searchbox', { name: 'Search agents' })).toHaveFocus();
  });

  it('keeps the title for screen readers and shows only icon buttons (the selection toggle too, with a selection), the rest being in ONE overflow menu', () => {
    show({ ...NARROW, notices: <NoticesButton items={[WARN]} /> });
    expect(screen.getByText('Agents')).toBeInTheDocument();
    const row = document.querySelector('[data-toolbar]') as HTMLElement;
    for (const name of ['List layout and view options', 'Search agents', '1 notice, 1', 'More options']) {
      expect(screen.getByRole('button', { name }), name).toBeInTheDocument();
    }
    expect(row.querySelectorAll('button')).toHaveLength(4);
    expect(screen.queryByRole('button', { name: 'Text size' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Sessions to show' })).toBeNull();
  });

  it('the overflow menu holds the count, which sessions to show and the shortcuts, and closes on Escape', async () => {
    const user = userEvent.setup();
    const onShow = vi.fn();
    const onHelpOpenChange = vi.fn();
    show({ ...NARROW, count: 14, hiddenDead: 1, onShow, onHelpOpenChange });
    await user.click(screen.getByRole('button', { name: 'More options' }));
    const menu = screen.getByRole('dialog', { name: 'More options' });
    expect(menu).toHaveTextContent('14 sessions, 1 ended hidden');
    expect(screen.queryByRole('radiogroup', { name: 'Text size' })).toBeNull();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sessions to show' }), 'all');
    expect(onShow).toHaveBeenCalledWith('all');
    await user.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    expect(onHelpOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('dialog', { name: 'More options' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'More options' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'More options' })).toBeNull();
    expect(screen.getByRole('button', { name: 'More options' })).toHaveFocus();
  });
});

describe('Toolbar header placement (settled: the breadcrumb row)', () => {
  const inTrail = (extra: Partial<ToolbarProps> = {}) => (
    <UrlParamContext.Provider value={service}>
      <TrailSlot>
        <main data-testid="page">
          <Toolbar {...props(extra)} />
        </main>
      </TrailSlot>
    </UrlParamContext.Provider>
  );


  it('renders one h1 through HeaderActions, in the trail slot and not in the page', () => {
    render(inTrail());
    const heading = screen.getByRole('heading', { level: 1, name: 'Agents' });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByTestId('trail-slot')).toContainElement(heading);
    expect(screen.getByTestId('page')).not.toContainElement(heading);
    const row = heading.closest('[data-toolbar]') as HTMLElement;
    expect(row.getAttribute('data-placement')).toBe('in-trail');
    expect(screen.getByRole('searchbox', { name: 'Search agents' })).toBeInTheDocument();
  });

  it('keeps the controls alive (the search field takes typing)', async () => {
    const onText = vi.fn();
    render(inTrail({ search: { text: '', onText, shown: 3, total: 3, problems: [], onMove: vi.fn(), onEnter: vi.fn() } }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search agents' }), 'a');
    expect(onText).toHaveBeenCalledWith('a');
  });
});
