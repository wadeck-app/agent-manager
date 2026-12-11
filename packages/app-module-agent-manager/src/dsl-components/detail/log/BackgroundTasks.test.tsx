import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
// violations-suppress: ts/no-deep-relative test fixtures of the logic folder
import { overview } from '../../logic/permissionsFixtures.js';
import { permissionsOf, row, useBackgroundTasks, type BackgroundTasksState } from '../deps.js';
import { hoverTip, liveTooltip } from '../status/liveTooltip.js';
import type { SessionGrantsFeed } from '../permissions/useSessionGrants.js';
import { BackgroundTasks } from './BackgroundTasks.js';
import { NOT_SEEN_FINISHED_TIP, startedText } from './BackgroundTaskRow.js';
import { SubagentAside, type RailTab } from './SubagentAside.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

const SID = '00000000-0000-4000-8000-000000000001';
const STARTED = new Date(2026, 11, 11, 14, 5, 0).getTime();
const READY: BackgroundTasksState = {
  status: 'ready',
  note: '',
  tasks: [
    { id: 't1', name: 'Bash', summary: 'npm run watch', startedAt: STARTED },
    { id: 't2', name: 'Monitor', summary: 'watch the log' },
  ],
};

function feedOf(cwd: string): SessionGrantsFeed {
  const data = overview([]);
  return { overview: data, view: permissionsOf(data, SID, cwd), error: '', loading: false, reload: vi.fn(), cli: { kind: 'loading' } };
}

const base = { mode: 'summary' as const, onMode: vi.fn(), order: 'recent' as const, onOrder: vi.fn(), keep: '1h' as const, onKeep: vi.fn(), items: [], selectedId: undefined, phase: 'idle' as const, onSelect: vi.fn(), note: '', problem: '', onDismissProblem: vi.fn() };

function Host({ background, collapsed: start }: { background: BackgroundTasksState | undefined; collapsed: boolean }) {
  const session = row({ sessionId: SID, cwd: '/w/shop' });
  const [tab, setTab] = useState<RailTab>('permissions');
  const [collapsed, setCollapsed] = useState(start);
  return <SubagentAside {...base} {...(background === undefined ? {} : { background })} session={session} grants={feedOf(session.cwd)} tab={tab} onTab={setTab} collapsed={collapsed} onCollapsed={setCollapsed} />;
}

describe('the Background tasks section', () => {
  it('lists each task with its name, one-line summary and start time under a count heading', () => {
    render(<BackgroundTasks state={READY} />);
    expect(screen.getByRole('heading', { name: 'Background tasks (2)' })).toBeInTheDocument();
    const first = document.querySelector('[data-background-task="t1"]') as HTMLElement;
    expect(within(first).getByText('Bash')).toBeInTheDocument();
    expect(within(first).getByText('npm run watch')).toBeInTheDocument();
    expect(within(first).getByText('started 14:05')).toBeInTheDocument();
    expect(startedText(STARTED)).toBe('started 14:05');
    const second = document.querySelector('[data-background-task="t2"]') as HTMLElement;
    expect(second.textContent).not.toMatch(/started/);
  });

  it('a row says in its tooltip that no completion notice was found, never that it runs', () => {
    render(<BackgroundTasks state={READY} />);
    hoverTip(within(document.querySelector('[data-background-task="t1"]') as HTMLElement).getByText('Bash'));
    expect(liveTooltip()).toHaveTextContent(NOT_SEEN_FINISHED_TIP);
    expect(NOT_SEEN_FINISHED_TIP).toBe('Not seen finished: no completion notice was found in the transcript; the task may still run or its notice was not written.');
    expect(document.body.textContent).not.toMatch(/\brunning\b/i);
  });

  it.each([['loading', { status: 'loading' } as BackgroundTasksState], ['no task', { status: 'ready', tasks: [], note: '' } as BackgroundTasksState]])('draws nothing for %s', (_name, state) => {
    const { container } = render(<BackgroundTasks state={state} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('a failure is shown with its text, not as an empty list', () => {
    render(<BackgroundTasks state={{ status: 'failed', text: 'The transcript cannot be read. Check the file.' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Background tasks could not be read: The transcript cannot be read. Check the file.');
  });

  it('shows the note about older tasks even when none is listed', () => {
    render(<BackgroundTasks state={{ status: 'ready', tasks: [], note: 'Older tasks could not be checked: x' }} />);
    expect(screen.getByRole('heading', { name: 'Background tasks (0)' })).toBeInTheDocument();
    expect(screen.getByText('Older tasks could not be checked: x')).toBeInTheDocument();
  });
});

describe('the right rail', () => {
  it('the open panel shows the section under the sub-agents on the Sub-agents tab', () => {
    function Open() {
      const session = row({ sessionId: SID, cwd: '/w/shop' });
      return <SubagentAside {...base} background={READY} session={session} grants={feedOf(session.cwd)} tab="subagents" onTab={vi.fn()} collapsed={false} onCollapsed={vi.fn()} />;
    }
    render(<Open />);
    expect(screen.getByText('This session has no sub-agents.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Background tasks (2)' })).toBeInTheDocument();
  });

  it('the collapsed rail shows an icon with a plain number and a tooltip, and opens the Sub-agents tab', () => {
    render(<Host background={READY} collapsed />);
    const button = screen.getByRole('button', { name: '2 background tasks not seen finished. Open the sub-agents panel' });
    expect(button).toHaveTextContent('2');
    hoverTip(button);
    expect(liveTooltip()).toHaveTextContent('2 background tasks not seen finished');
    fireEvent.click(button);
    expect(screen.getByRole('complementary', { name: 'Sub-agents' })).toBeInTheDocument();
  });

  it.each([['none', { status: 'ready', tasks: [], note: '' } as BackgroundTasksState], ['loading', { status: 'loading' } as BackgroundTasksState], ['failed', { status: 'failed', text: 'x' } as BackgroundTasksState], ['not read', undefined]])('the collapsed rail has no item when %s', (_name, background) => {
    render(<Host background={background} collapsed />);
    expect(screen.queryByRole('button', { name: /background task/ })).toBeNull();
  });
});

describe('useBackgroundTasks', () => {
  const answer = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as unknown as Response;

  it('reads the route, and again when the refresh key moves', async () => {
    const fetchMock = vi.fn(async (_url: string) => answer({ ok: true, tasks: [{ id: 't1', name: 'Bash', summary: 's' }], reachedStart: true, note: '' }));
    vi.stubGlobal('fetch', fetchMock);
    const { result, rerender } = renderHook(({ key }: { key: string }) => useBackgroundTasks(SID, key), { initialProps: { key: 'c1' } });
    expect(result.current).toEqual({ status: 'loading' });
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', tasks: [{ id: 't1' }] }));
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(`/sessions/${SID}/background-tasks`);
    await act(async () => rerender({ key: 'c2' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it('an error answer becomes a failure with message and hint, not an empty list', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ ok: false, error: { code: 'transcript-unreadable', message: 'Cannot read', hint: 'Check the file' } })));
    const { result } = renderHook(() => useBackgroundTasks(SID, null));
    await waitFor(() => expect(result.current).toEqual({ status: 'failed', text: 'Cannot read. Check the file' }));
  });
});

describe('useBackgroundTasks: a malformed answer', () => {
  it('an ok answer with no task list is a failure, never an empty list', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true, entries: [] }) }) as unknown as Response));
    const { result } = renderHook(() => useBackgroundTasks(SID, null));
    await waitFor(() => expect(result.current).toMatchObject({ status: 'failed', text: expect.stringMatching(/no task list/) }));
  });
});

// A long command used to be cut on one line, which made the rail scroll sideways: it is monospace and wraps over several lines.
describe('a long task command', () => {
  it('is monospace and wraps instead of being truncated', () => {
    const command = 'cd C:/Workspace_Tooling/app-core && queue wait ci 5bee60c --name app-core.ci-5bee60c --since 1h --cli-foreground';
    render(<BackgroundTasks state={{ status: 'ready', note: '', tasks: [{ id: 't9', name: 'Bash', summary: command }] }} />);
    const line = screen.getByText(command);
    expect(line.className).toContain('font-mono');
    expect(line.className).toContain('break-all');
    expect(line.className).not.toContain('truncate');
  });
});
