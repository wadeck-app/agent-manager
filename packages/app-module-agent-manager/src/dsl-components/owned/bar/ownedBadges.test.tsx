import { render, within } from '@testing-library/react';
import { UrlParamContext } from '@wadeck-app/dsl-ui';
import { describe, expect, it } from 'vitest';
import { GroupsList } from '#dsl-components/lists/modes/GroupsList.js';
import { InboxList } from '#dsl-components/lists/modes/InboxList.js';
import { TreeList } from '#dsl-components/lists/modes/TreeList.js';
import type { ListProps } from '#dsl-components/lists/common.js';
import { ownedRow, row } from '#commons/situations/sessions.js';
import { parseQuery } from '#dsl-components/logic/forms/fuzzy.js';
import { tabCounts } from '#dsl-components/logic/list/inbox.js';
import { DEFAULT_VIEW_OPTIONS } from '#dsl-components/logic/list/viewOptions.js';
import { ownedStateChip } from '#dsl-components/logic/owned.js';

const noop = (): void => undefined;
// The Inbox opens on its All tab so every row is listed.
const service = { get: (key: string) => (key === 'tab' ? 'all' : null), set: noop };

function draw(List: (props: ListProps) => React.ReactNode, sessions: ListProps['sessions']) {
  return render(
    <UrlParamContext.Provider value={service}>
      <List sessions={sessions} selectedId={undefined} onSelect={noop} now={2_000_000} query={parseQuery('')} searching={false} options={DEFAULT_VIEW_OPTIONS} />
    </UrlParamContext.Provider>,
  );
}

const sessions = () => [
  row({ folder: 'plain', displayName: 'name-plain', state: 'idle' }),
  ownedRow({ folder: 'web', displayName: 'name-web', state: 'working', ownedState: 'running' }),
  ownedRow({ folder: 'term', displayName: 'name-term', host: 'hc', ownedState: 'unobserved', state: 'idle' }),
  ownedRow({ folder: 'perm', displayName: 'name-perm', state: 'needs-you', status: 'waiting', reason: 'permission prompt', ownedState: 'requires_action', pendingPermissions: 2 }),
  ownedRow({ folder: 'new', displayName: 'name-new', state: 'idle', registryPending: true, ownedState: 'idle', lastActivity: '' }),
];

/** The row of the list whose text holds the name. */
function rowOf(name: string): HTMLElement {
  const found = Array.from(document.querySelectorAll<HTMLElement>('[data-session-id]')).find((element) => element.textContent?.includes(name));
  if (found === undefined) {
    throw new Error(`no row for ${name}`);
  }
  return found;
}

// The Tree row is the Herdr row: it writes no host badge and no owned chip (the host is in the tooltip of the program icon, tested below).
describe.each([
  ['Groups', GroupsList],
  ['Inbox', InboxList],
] as const)('owned badges in the %s list', (_name, List) => {
  it('shows Web / Terminal and the attention states of owned sessions, and nothing on a discovered row', () => {
    draw(List, sessions());
    const plain = rowOf('name-plain');
    expect(plain.querySelector('[data-host-badge]')).toBeNull();
    expect(plain.querySelector('[data-owned-state]')).toBeNull();
    const web = rowOf('name-web');
    const webBadge = web.querySelector('[data-host-badge="stream-json"]');
    expect(webBadge).toHaveAttribute('aria-label');
    expect(webBadge?.getAttribute('aria-label')).toMatch(/^Web:/);
    // Running is the spinner state icon of the row already: no second chip in the list.
    expect(web.querySelector('[data-owned-state]')).toBeNull();
    const termBadge = rowOf('name-term').querySelector('[data-host-badge="hc"]');
    expect(termBadge).toHaveAttribute('aria-label');
    expect(termBadge?.getAttribute('aria-label')).toMatch(/^Terminal:/);
    expect(within(rowOf('name-perm')).getByRole('img', { name: 'Waiting for permission (2)' })).toBeInTheDocument();
    const starting = rowOf('name-new');
    expect(within(starting).getByRole('img', { name: 'Starting...' })).toBeInTheDocument();
    expect(starting).toHaveTextContent('Starting... no transcript yet');
  });
});

describe('owned state chips', () => {
  it('names the four states of the plan, quiet only for running', () => {
    expect(ownedStateChip(ownedRow({ ownedState: 'running' }))).toMatchObject({ label: 'Running', quiet: true });
    expect(ownedStateChip(ownedRow({ ownedState: 'requires_action', pendingPermissions: 1 }))).toMatchObject({ label: 'Waiting for permission', tone: 'attention', quiet: false });
    expect(ownedStateChip(ownedRow({ ownedState: 'interrupted' }))).toMatchObject({ label: 'Interrupted', quiet: false });
    expect(ownedStateChip(ownedRow({ ownedState: 'exited' }))).toMatchObject({ label: 'Exited', quiet: false });
    expect(ownedStateChip(ownedRow({ ownedState: 'exited' }))?.meaning).toBe('The claude process of this session is not running. The conversation is kept: Resume (header) brings it back when the session can be resumed.');
    expect(ownedStateChip(ownedRow({ ownedState: 'idle' }))).toBeUndefined();
    expect(ownedStateChip(row())).toBeUndefined();
  });

  it('a session waiting for permission counts in the Inbox Needs you tab', () => {
    const counts = tabCounts(sessions());
    expect(counts['needs-you']).toBe(1);
  });
});

describe('the Herdr row of the Tree', () => {
  it('writes the host of an owned session in the tooltip of the program icon, and no host badge or owned chip', () => {
    draw(TreeList, sessions());
    expect(rowOf('name-web')).toHaveTextContent(/, Web session/);
    expect(rowOf('name-term')).toHaveTextContent(/, Terminal session/);
    expect(rowOf('name-plain')).not.toHaveTextContent('session');
    expect(document.querySelector('[data-host-badge], [data-owned-state]')).toBeNull();
  });
});

describe('the interrupted row in the Inbox list', () => {
  it('shows the Interrupted chip (the row is kept in the alive list)', () => {
    draw(InboxList, [ownedRow({ folder: 'cut', displayName: 'name-cut', state: 'ended', alive: false, ownedState: 'interrupted' })]);
    expect(within(rowOf('name-cut')).getByRole('img', { name: /^Interrupted/ })).toBeInTheDocument();
  });
});

describe('background session chips', () => {
  it('a waiting background session says the terminal answers it, never Allow or Deny', () => {
    const chip = ownedStateChip(ownedRow({ host: 'bg', ownedState: 'requires_action', pendingPermissions: 0 }));
    expect(chip).toMatchObject({ label: 'Waiting in the terminal', tone: 'attention', quiet: false });
    expect(chip?.meaning).toContain('claude attach');
    expect(chip?.meaning).not.toMatch(/Allow|Deny/);
  });

  it('an idle or running background session behaves like the others', () => {
    expect(ownedStateChip(ownedRow({ host: 'bg', ownedState: 'running' }))).toMatchObject({ label: 'Running', quiet: true });
    expect(ownedStateChip(ownedRow({ host: 'bg', ownedState: 'exited' }))).toMatchObject({ label: 'Exited' });
  });
});
