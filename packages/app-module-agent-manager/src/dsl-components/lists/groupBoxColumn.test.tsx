import { UrlParamContext, type UrlParamService } from '@wadeck-app/dsl-ui';
import { render } from '@testing-library/react';
import { useEffect } from 'react';
import { describe, expect, it } from 'vitest';
import { row } from '#commons/situations/sessions.js';
import { parseQuery } from '../logic/forms/fuzzy.js';
import { agentId } from '../logic/states.js';
import { DEFAULT_VIEW_OPTIONS } from '../logic/list/viewOptions.js';
import type { CustomGroupDto } from '../shared.js';
import { CustomList } from './modes/CustomList.js';
import { GroupsList } from './modes/GroupsList.js';
import { SelectionProvider, useSelection } from './selection.js';
import { TreeList } from './modes/TreeList.js';

const NOW = 2_000_000;
const a1 = row({ folder: 'shop', displayName: 'a-one', customGroupId: 'a', customGroupOrder: 0, state: 'idle' });
const free = row({ folder: 'docs', displayName: 'free-one', state: 'idle' });
const group = (id: string): CustomGroupDto => ({ id, name: `Group ${id}`, color: null, collapsed: false, order: 0, sort: 'manual', bodyColor: null });
const api = {
  groups: [group('a'), group('empty')],
  move: () => Promise.resolve(),
  create: () => Promise.resolve(undefined),
  update: () => Promise.resolve(),
  remove: () => Promise.resolve(),
  reorder: () => Promise.resolve(),
};

function TurnOn() {
  const selection = useSelection();
  useEffect(() => {
    selection?.setMode(true);
    // Once, on mount.
  }, []);
  return null;
}

function Wrap({ inMode, children }: { inMode: boolean; children: React.ReactNode }) {
  const service: UrlParamService = { get: () => null, set: () => undefined };
  return (
    <UrlParamContext.Provider value={service}>
      <SelectionProvider existing={new Set([agentId(a1), agentId(free)])}>
        {inMode ? <TurnOn /> : null}
        {children}
      </SelectionProvider>
    </UrlParamContext.Provider>
  );
}

const common = { selectedId: undefined, onSelect: () => undefined, now: NOW, query: parseQuery(''), searching: false, options: DEFAULT_VIEW_OPTIONS };

/** The header element holding a group checkbox: the checkbox must come before every other control of it, the fold chevron included. */
function expectBoxFirst(container: HTMLElement): void {
  const boxes = Array.from(container.querySelectorAll<HTMLElement>('[data-group-checkbox]'));
  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) {
    const header = box.closest<HTMLElement>('[role="treeitem"]');
    // The box is the first drawn item of the header, so it shares the column of the boxes of the rows.
    const first = Array.from(header?.querySelectorAll<HTMLElement>('svg, [data-group-checkbox], [data-row-checkbox]') ?? [])[0];
    expect(first?.closest('[data-group-checkbox]') ?? first).toBe(box.closest('[data-group-checkbox]') ?? box);
  }
}

describe('the group checkbox is the first item of its header (one column with the rows)', () => {
  it('custom groups (the Tree), the empty group included', () => {
    const { container } = render(
      <Wrap inMode>
        <CustomList sessions={[a1, free]} {...common} groups={api} />
      </Wrap>,
    );
    expect(container.querySelectorAll('[data-group-checkbox]').length).toBeGreaterThanOrEqual(2);
    expectBoxFirst(container);
  });

  it('the Tree: its custom groups (empty one included) and its by-workspace folders', () => {
    const { container } = render(
      <Wrap inMode>
        <TreeList sessions={[a1, free]} {...common} groups={api} />
      </Wrap>,
    );
    expectBoxFirst(container);
  });

  it('the state groups of the Groups mode', () => {
    const { container } = render(
      <Wrap inMode>
        <GroupsList sessions={[a1, free]} {...common} />
      </Wrap>,
    );
    expect(container.querySelectorAll('[data-group-checkbox]').length).toBeGreaterThan(0);
  });

  it('outside the mode no box and no room are kept: the chevron is the first item', () => {
    const { container } = render(
      <Wrap inMode={false}>
        <CustomList sessions={[a1, free]} {...common} groups={api} />
      </Wrap>,
    );
    expect(container.querySelectorAll('[data-group-checkbox]')).toHaveLength(0);
    const header = container.querySelector<HTMLElement>('[data-group-id="a"]');
    expect(header?.firstElementChild?.tagName.toLowerCase()).toBe('svg');
  });
});
