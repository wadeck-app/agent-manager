import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UrlParamContext, type UrlParamService } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answer } from '#commons/situations/logEntries.js';
import { resetPending } from '../detail/pending.js';
import { ownedDto, row } from '#commons/situations/sessions.js';
import { ADOPT_POLL_MS } from '../logic/forms/adoptExternal.js';
import { currentActions, stubFetch } from '../owned/testActions.js';
import { Workspace } from './Workspace.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
beforeEach(() => {
  resetPending();
  Element.prototype.scrollIntoView = vi.fn();
});

// The adoption of an external session in the workspace (#71 slice A): the session leaves the list when its process is exited, and the dialog must survive that.
const EXT = '22222222-2222-4222-8222-222222222222';

function Page({ sessions }: { sessions: ReturnType<typeof row>[] }) {
  const [params, setParams] = useState<Record<string, string>>({ session: EXT });
  const service: UrlParamService = { get: (key) => params[key] ?? null, set: (key, value) => setParams((current) => { const next = { ...current }; if (value === null) { delete next[key]; } else { next[key] = value; } return next; }) };
  return (
    <UrlParamContext.Provider value={service}>
      <Workspace sessions={sessions} userStateError="" hiddenDead={0} ownedError={null} ownedErrorText="" pageActions={currentActions()} />
    </UrlParamContext.Provider>
  );
}

describe('the adoption dialog survives the session leaving the list', () => {
  it('waits for the process to exit, the row vanishes, the dialog stays and adopts; the Web session is listed and selected', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let state: 'other-terminal' | 'ended' = 'other-terminal';
    const { calls } = stubFetch({
      'GET /owned': { body: { ok: true, generatedAt: 'now', daemon: {}, sessions: [] } },
      [`GET /sessions/${EXT}/log`]: { body: answer([]) },
      [`GET /owned/${EXT}/adopt-check`]: () => ({ body: { ok: true, check: { id: EXT, state, pid: state === 'ended' ? undefined : 5001, cwd: '/work/shop', model: 'haiku', message: 'm' } } }),
      [`POST /owned/${EXT}/adopt`]: { body: { ok: true, session: ownedDto({ id: EXT, hostKind: 'stream-json', state: 'idle' }), from: 'ended', forced: false, readiness: { state: 'free', reasons: [] }, notes: [] } },
    });
    const view = render(<Page sessions={[row({ sessionId: EXT, displayName: 'terminal one', alive: true })]} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Adopt into Web' }));
    await screen.findByRole('dialog', { name: 'Exit the session first' });

    // The user exits the process: the registry file goes, the page no longer lists the session.
    state = 'ended';
    view.rerender(<Page sessions={[]} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ADOPT_POLL_MS + 100);
    });
    const ready = await screen.findByRole('dialog', { name: 'Adopt this session into Web?' });
    await userEvent.click(within(ready).getByRole('button', { name: 'Adopt' }));
    await screen.findByRole('dialog', { name: 'Session adopted' });
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ id: EXT, force: false }]);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    // The adopted session is in the page at once (the daemon's answer), selected.
    await waitFor(() => expect(document.querySelector(`[data-session-id="${EXT}"]`)).not.toBeNull());
  });

  it('a session that is not in the list offers Adopt on its page', async () => {
    stubFetch({ 'GET /owned': { body: { ok: true, generatedAt: 'now', daemon: {}, sessions: [] } } });
    render(<Page sessions={[row({ sessionId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' })]} />);
    expect(await screen.findByText(/is not in the list/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adopt into Web' })).toBeEnabled();
  });
});
