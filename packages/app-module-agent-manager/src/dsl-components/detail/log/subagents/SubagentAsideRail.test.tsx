import { fireEvent, screen, within } from '@testing-library/react';
import { render } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { overview } from '#commons/situations/permissions.js';
import { permissionsOf, row } from '#dsl-components/detail/deps.js';
import type { GrantDto, SessionGrantsDto } from '#dsl-components/detail/deps.js';
import type { GuardrailBlocksDto } from '#dsl-components/shared.js';
import { hoverTip, liveTooltip } from '#dsl-components/detail/status/liveTooltip.js';
import type { CliGrantsState, SessionGrantsFeed } from '#dsl-components/detail/permissions/grants/useSessionGrants.js';
import { SubagentAside, type RailTab } from './SubagentAside.js';
import { subagent } from '#commons/situations/logEntries.js';
import { flattenSubagents } from './subagentModel.js';

afterEach(() => {
  vi.useRealTimers();
});

const SID = '00000000-0000-4000-8000-000000000001';
const BLOCKS: GuardrailBlocksDto = { total: 9, categories: [{ category: 'rm', count: 9 }], timeout: false, recent: { total: 3, categories: [{ category: 'rm', count: 2 }, { category: 'kill', count: 1 }] } };
const future = Date.now() + 600_000;
const grant = (id: string): GrantDto => ({ id, category: 'rm', mode: 'ttl', expiresAt: future, remainingMs: 600_000, sessionId: SID, sessionName: '', project: '/w/shop', rationale: 'r', used: 0, maxUses: null });

const cliData = (categories: string[]): SessionGrantsDto => ({
  ok: true,
  code: '',
  sessionId: SID,
  cwd: '/w/shop',
  cwdNote: '',
  errorText: '',
  grants: categories.map((category, index) => ({ id: `0000000${index}`, category, mode: 'ttl', sessionId: SID, expiresAt: future, remainingMs: 600_000, remainingText: '10 min', usesLeft: null, reason: 'r', origin: null })),
});

function feedOf(grants: GrantDto[], cwd: string, cli: CliGrantsState = { kind: 'loading' }, unreadableFiles = false): SessionGrantsFeed {
  const data = overview(grants);
  const files = unreadableFiles ? { ...data, problems: [{ file: 'x/guardrails.json', message: 'not JSON', hint: 'fix it' }] } : data;
  return { overview: files, view: permissionsOf(files, SID, cwd), error: '', loading: false, reload: vi.fn(), cli };
}

const base = { mode: 'summary' as const, onMode: vi.fn(), order: 'recent' as const, onOrder: vi.fn(), keep: '1h' as const, onKeep: vi.fn(), selectedId: undefined, phase: 'idle' as const, onSelect: vi.fn(), note: '', problem: '', onDismissProblem: vi.fn() };

function Host({ blocks, grants, count = 265, cli, unreadableFiles }: { blocks: GuardrailBlocksDto | undefined; grants: GrantDto[]; count?: number; cli?: CliGrantsState; unreadableFiles?: boolean }) {
  const session = row({ sessionId: SID, cwd: '/w/shop', guardrailBlocks: blocks });
  const items = flattenSubagents(Array.from({ length: count }, (_unused, index) => subagent({ agentId: `a${index}`, status: 'finished' })));
  const [tab, setTab] = useState<RailTab>('subagents');
  const [collapsed, setCollapsed] = useState(true);
  return <SubagentAside {...base} items={items} session={session} grants={feedOf(grants, session.cwd, cli, unreadableFiles)} tab={tab} onTab={setTab} collapsed={collapsed} onCollapsed={setCollapsed} />;
}

describe('the collapsed right rail: the same stacked icon and number for every count, each with a tooltip', () => {
  it('the sub-agent total says what the number is, in a tooltip, and is announced once', () => {
    render(<Host blocks={undefined} grants={[]} />);
    const total = screen.getByRole('img', { name: '265 sub-agents' });
    expect(total).toHaveTextContent('265');
    expect(total.querySelector('[aria-hidden="true"]')).not.toBeNull();
    hoverTip(total);
    expect(liveTooltip()).toHaveTextContent('265 sub-agents');
  });

  it('a blocked item shows the recent blocks with the tooltip of the header chip, and opens the Permissions tab', () => {
    render(<Host blocks={BLOCKS} grants={[]} />);
    const button = screen.getByRole('button', { name: '3 blocked in the last 30 min. Open the Permissions tab' });
    expect(button).toHaveTextContent('3');
    hoverTip(button);
    const tip = liveTooltip();
    expect(tip).toHaveTextContent('Blocked 3 times in the last 30 min');
    expect(within(tip).getByText('rm')).toBeInTheDocument();
    fireEvent.click(button);
    expect(screen.getByRole('complementary', { name: 'Permissions' })).toBeInTheDocument();
  });

  it.each([['no counters', undefined], ['no recent block', { ...BLOCKS, recent: { total: 0, categories: [] } }]])('%s: no blocked item', (_name, blocks) => {
    render(<Host blocks={blocks} grants={[]} />);
    expect(screen.queryByRole('button', { name: /blocked in the last 30 min/ })).toBeNull();
  });

  it('the shield shows the active bypasses as a plain number, no corner badge, with its tooltip', () => {
    render(<Host blocks={undefined} grants={[grant('g1'), grant('g2')]} />);
    const button = screen.getByRole('button', { name: 'Permissions: 2 active bypasses' });
    expect(button).toHaveTextContent('2');
    expect(button.querySelector('[data-permissions-badge]')).toBeNull();
    hoverTip(button);
    expect(liveTooltip()).toHaveTextContent('Permissions: 2 active bypasses');
  });

  it('the shield draws no number for zero bypasses (the admin CLI answered with none)', () => {
    render(<Host blocks={undefined} grants={[]} cli={{ kind: 'ok', data: cliData([]) }} />);
    expect(screen.getByRole('button', { name: 'Permissions: 0 active bypasses' })).toHaveTextContent('');
  });

  // AGENT-98: the files overview had no grant for the session (8 files unreadable) while the admin CLI listed 4: the rail said 0 beside a list of 4.
  it('the number is the one of the list: the admin CLI grants of the session, even when the files overview has none', () => {
    render(<Host blocks={undefined} grants={[]} cli={{ kind: 'ok', data: cliData(['git-commit', 'git-push', 'rm', 'kill']) }} unreadableFiles />);
    expect(screen.getByRole('button', { name: 'Permissions: 4 active bypasses' })).toHaveTextContent('4');
  });

  it('never a 0 that nothing proves: no CLI answer yet, or unreadable files, give the plain label and no number', () => {
    render(<Host blocks={undefined} grants={[]} />);
    const button = screen.getByRole('button', { name: 'Permissions' });
    expect(button).toHaveTextContent('');
    expect(screen.queryByRole('button', { name: /0 active bypasses/ })).toBeNull();
  });
});
