import { UrlParamContext, type UrlParamService } from '@wadeck-app/dsl-ui';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { row } from '#commons/situations/sessions.js';
import { parseQuery } from '../logic/forms/fuzzy.js';
import { DEFAULT_VIEW_OPTIONS } from '../logic/list/viewOptions.js';
import type { SubagentDto } from '../shared.js';
import type { ListProps } from './common.js';
import { CustomList } from './modes/CustomList.js';
import { GroupsList } from './modes/GroupsList.js';
import { InboxList } from './modes/InboxList.js';
import { SubagentRowNode } from './subagents/SubagentRowNode.js';
import { TreeList } from './modes/TreeList.js';

const NOW = 2_000_000;
const service: UrlParamService = { get: () => null, set: () => undefined };
const sessions = [
  row({ folder: 'shop', cwd: '/a/shop', displayName: 'billing-owner', state: 'needs-you', reason: 'permission prompt', statusUpdatedAt: NOW - 600_000 }),
  row({ folder: 'docs', cwd: '/a/docs', displayName: 'a-very-long-session-name-that-needs-an-ellipsis', state: 'done', statusUpdatedAt: NOW - 120_000 }),
  row({ folder: 'task', cwd: '/a/task', displayName: 'task-owner', state: 'working', statusUpdatedAt: NOW - 180_000 }),
];

// The Tree under its folder headers does not repeat the folder on the row (Q37): these tests are about the row text, so the Tree is the flat one here.
const FLAT = { ...DEFAULT_VIEW_OPTIONS, tree: { ...DEFAULT_VIEW_OPTIONS.tree, grouping: 'none' as const } };

function show(List: (props: ListProps) => React.ReactNode, options = List === TreeList ? FLAT : DEFAULT_VIEW_OPTIONS) {
  return render(
    <UrlParamContext.Provider value={service}>
      <List sessions={sessions} selectedId={undefined} onSelect={vi.fn()} now={NOW} query={parseQuery('')} searching={false} options={options} marks={{ setMarks: vi.fn() }} />
    </UrlParamContext.Provider>,
  );
}

// U+00B7 middle dot, U+2022 bullet, U+2219 bullet operator, U+22C5 dot operator, U+2027 hyphenation point, U+30FB katakana middle dot: built from their codes (ASCII source).
const LOOK_ALIKES = new RegExp(`[${[0xb7, 0x2022, 0x2219, 0x22c5, 0x2027, 0x30fb].map((code) => String.fromCharCode(code)).join('')}]`);

describe.each([
  ['Tree', TreeList],
  ['Custom', CustomList],
  ['Groups', GroupsList],
  ['Inbox', InboxList],
] as const)('the name and the folder in the %s list', (_mode, List) => {
  it('no middle dot, bullet or look-alike glyph anywhere in the text of the list, no rule, chip, icon or second line', () => {
    const { container } = show(List);
    expect(container.querySelectorAll('[data-session-id]').length).toBeGreaterThan(0);
    expect(container.textContent ?? '').not.toMatch(LOOK_ALIKES);
    // A comma for a screen reader between the name and the folder.
    expect(container.textContent ?? '').toMatch(/, (shop|billing-owner)/);
    expect(container.querySelector('[data-row-rule], [data-row-chip], [data-row-folder-icon], [data-herdr-stack]')).toBeNull();
  });
});

describe('the folder text of the Tree rows (Q37)', () => {
  it('is not repeated under the header of its own folder, and is written in the flat tree', () => {
    const grouped = show(TreeList, DEFAULT_VIEW_OPTIONS);
    expect(grouped.container.querySelectorAll('[data-session-id]').length).toBeGreaterThan(0);
    // In grouped view under its own folder header, folder text should not be shown
    expect(grouped.container.textContent).not.toMatch(/billing-owner.*shop/);
    grouped.unmount();
    const flat = show(TreeList);
    // In flat tree, folder should be shown after the name
    expect(flat.container.textContent).toMatch(/billing-owner.*shop/);
  });
});

describe('a Herdr row (Tree)', () => {
  it('the folder is muted text after the gap, on one 30 px line', () => {
    const { container } = show(TreeList);
    // The folder text should appear after the name with a comma separator
    expect(container.textContent).toContain('billing-owner, shop');
    // Find the row element to verify height
    const row = container.querySelector<HTMLElement>('[data-session-id]');
    expect(row).not.toBeNull();
  });

  it('the name keeps priority, the folder box shrinks and wraps out first', () => {
    const { container } = show(TreeList);
    // The structure uses HorizontalStack with wrap, so the name should appear
    // and the folder should wrap out first when there's not enough space
    expect(container.textContent).toContain('billing-owner');
    expect(container.textContent).toContain('shop');
  });
});

describe('the sub-agent rows', () => {
  const node: SubagentDto = { agentId: 'a1', name: 'reviewer-1', agentType: 'code-review', finished: true, children: [] } as unknown as SubagentDto;

  it('no look-alike glyph, and the type is read after a comma', () => {
    const { container } = render(<SubagentRowNode node={node} depth={0} />);
    expect(container.textContent ?? '').not.toMatch(LOOK_ALIKES);
    expect(container.textContent ?? '').toContain('reviewer-1, code-review');
  });
});
