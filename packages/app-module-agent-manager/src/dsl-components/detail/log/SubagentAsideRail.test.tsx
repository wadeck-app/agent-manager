import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
// violations-suppress: ts/no-deep-relative test fixtures of the logic folder
import { overview } from '@/dsl-components/logic/permissionsFixtures.js';
import { permissionsOf, row } from '../deps.js';
import type { GrantDto } from '../deps.js';
// violations-suppress: ts/no-deep-relative test fixtures of the shared types
import type { GuardrailBlocksDto } from '@/dsl-components/shared.js';
import { hoverTip, liveTooltip } from '../status/liveTooltip.js';
import type { SessionGrantsFeed } from '../permissions/useSessionGrants.js';
import { SubagentAside, type RailTab } from './SubagentAside.js';
import { subagent } from './entryFixtures.js';
import { flattenSubagents } from './subagentModel.js';

afterEach(() => {
  vi.useRealTimers();
});

const SID = '00000000-0000-4000-8000-000000000001';
const BLOCKS: GuardrailBlocksDto = { total: 9, categories: [{ category: 'rm', count: 9 }], timeout: false, recent: { total: 3, categories: [{ category: 'rm', count: 2 }, { category: 'kill', count: 1 }] } };
const future = Date.now() + 600_000;
const grant = (id: string): GrantDto => ({ id, category: 'rm', mode: 'ttl', expiresAt: future, remainingMs: 600_000, sessionId: SID, sessionName: '', project: '/w/shop', rationale: 'r', used: 0, maxUses: null });

function feedOf(grants: GrantDto[], cwd: string): SessionGrantsFeed {
  const data = overview(grants);
  return { overview: data, view: permissionsOf(data, SID, cwd), error: '', loading: false, reload: vi.fn(), cli: { kind: 'loading' } };
}

const base = { mode: 'summary' as const, onMode: vi.fn(), order: 'recent' as const, onOrder: vi.fn(), keep: '1h' as const, onKeep: vi.fn(), selectedId: undefined, phase: 'idle' as const, onSelect: vi.fn(), note: '', problem: '', onDismissProblem: vi.fn() };

function Host({ blocks, grants, count = 265 }: { blocks: GuardrailBlocksDto | undefined; grants: GrantDto[]; count?: number }) {
  const session = row({ sessionId: SID, cwd: '/w/shop', guardrailBlocks: blocks });
  const items = flattenSubagents(Array.from({ length: count }, (_unused, index) => subagent({ agentId: `a${index}`, status: 'finished' })));
  const [tab, setTab] = useState<RailTab>('subagents');
  const [collapsed, setCollapsed] = useState(true);
  return <SubagentAside {...base} items={items} session={session} grants={feedOf(grants, session.cwd)} tab={tab} onTab={setTab} collapsed={collapsed} onCollapsed={setCollapsed} />;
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

  it('the shield draws no number for zero bypasses', () => {
    render(<Host blocks={undefined} grants={[]} />);
    expect(screen.getByRole('button', { name: 'Permissions: 0 active bypasses' })).toHaveTextContent('');
  });
});
