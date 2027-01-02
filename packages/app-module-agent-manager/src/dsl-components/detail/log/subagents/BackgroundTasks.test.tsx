import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { overview } from '#commons/situations/permissions.js';
import { permissionsOf, row, type BackgroundTasksOk } from '#dsl-components/detail/deps.js';
import { GuardrailsFeedProvider, type BackgroundTasksSourceValue } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { useBackgroundTasks, type BackgroundTasksState } from './useBackgroundTasks.js';
import { hoverTip, liveTooltip } from '#dsl-components/detail/status/liveTooltip.js';
import type { SessionGrantsFeed } from '#dsl-components/detail/permissions/grants/useSessionGrants.js';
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
    hoverTip(within(document.querySelector('[data-background-task="t1"]') as HTMLElement).getByText('Bash').parentElement as HTMLElement);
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

const OTHER = '00000000-0000-4000-8000-000000000002';
const okBody = (over: Partial<BackgroundTasksOk> = {}): BackgroundTasksOk => ({ ok: true, sessionId: SID, tasks: [{ id: 't1', name: 'Bash', summary: 's' }], reachedStart: true, note: '', ...over });

function hostOf(source: BackgroundTasksSourceValue | undefined, onRefresh = vi.fn(async () => undefined)) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <GuardrailsFeedProvider guardrails={overview([])} grants={undefined} rules={undefined} backgroundTasks={source} models={undefined} owned={undefined} onRefresh={onRefresh}>
      {children}
    </GuardrailsFeedProvider>
  );
  return { wrapper, onRefresh };
}

describe('useBackgroundTasks: the page source `backgroundTasks`', () => {
  it('throws with an actionable message without the GuardrailsFeedProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useBackgroundTasks(SID, null))).toThrow(/GuardrailsFeedProvider/);
  });

  it('is loading until the source answers (or is skipped: no session in the URL), and requests nothing itself', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useBackgroundTasks(SID, 'c1'), { wrapper: hostOf(undefined).wrapper });
    expect(result.current).toEqual({ status: 'loading' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('is ready with the answer of this session, whatever the case of the id', () => {
    const { result } = renderHook(() => useBackgroundTasks(SID, null), { wrapper: hostOf(okBody({ sessionId: SID.toUpperCase() })).wrapper });
    expect(result.current).toEqual({ status: 'ready', tasks: [{ id: 't1', name: 'Bash', summary: 's' }], note: '' });
  });

  it('is loading while the answer on hand belongs to another session (the selection just changed), never its tasks', () => {
    const { result } = renderHook(() => useBackgroundTasks(SID, null), { wrapper: hostOf(okBody({ sessionId: OTHER })).wrapper });
    expect(result.current).toEqual({ status: 'loading' });
  });

  it('a failure served as data is a failure with its text, not an empty list', () => {
    const body: BackgroundTasksSourceValue = { ok: false, errorText: 'Cannot read. Check the file' };
    const { result } = renderHook(() => useBackgroundTasks(SID, null), { wrapper: hostOf(body).wrapper });
    expect(result.current).toEqual({ status: 'failed', text: 'Cannot read. Check the file' });
  });

  it('a failure with no text is said, never read as no task', () => {
    const { result } = renderHook(() => useBackgroundTasks(SID, null), { wrapper: hostOf({ ok: false } as unknown as BackgroundTasksSourceValue).wrapper });
    expect(result.current).toMatchObject({ status: 'failed', text: expect.stringMatching(/does not say why/) });
  });

  it('an ok answer with no task list is a failure, never an empty list', () => {
    const { result } = renderHook(() => useBackgroundTasks(SID, null), { wrapper: hostOf({ ok: true, sessionId: SID, entries: [] } as unknown as BackgroundTasksSourceValue).wrapper });
    expect(result.current).toMatchObject({ status: 'failed', text: expect.stringMatching(/no task list/) });
  });

  it('asks the page to re-run the source when the refresh key moves, not for its first value nor while it is null', async () => {
    const { wrapper, onRefresh } = hostOf(okBody());
    const { rerender } = renderHook(({ key }: { key: string | null }) => useBackgroundTasks(SID, key), { wrapper, initialProps: { key: null as string | null } });
    await act(async () => rerender({ key: 'c1' }));
    expect(onRefresh).not.toHaveBeenCalled();
    await act(async () => rerender({ key: 'c1' }));
    expect(onRefresh).not.toHaveBeenCalled();
    await act(async () => rerender({ key: 'c2' }));
    expect(onRefresh.mock.calls).toEqual([['backgroundTasks']]);
  });
});
