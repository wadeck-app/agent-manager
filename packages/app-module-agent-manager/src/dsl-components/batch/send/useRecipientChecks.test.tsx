import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { statusFixture } from '#commons/situations/replyStatus.js';
import type { FeedActions, PageActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { FeedHost } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { row } from '#commons/situations/sessions.js';
import { agentId } from '#dsl-components/logic/states.js';
import { useRecipientChecks } from './useRecipientChecks.js';

const wrapper = (actions: PageActions) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <FeedHost actions={actions}>{children}</FeedHost>;
  };

const alive = row({ displayName: 'alive-one' });
const other = row({ displayName: 'alive-two' });
const gone = row({ displayName: 'gone', alive: false, state: 'ended' });

describe('useRecipientChecks (readReplyStatus)', () => {
  it('asks readReplyStatus once per running session with its id, and never for a session that is gone', async () => {
    const readReplyStatus = vi.fn<FeedActions['readReplyStatus']>(async () => statusFixture());
    const { result } = renderHook(() => useRecipientChecks([alive, gone, other]), { wrapper: wrapper({ readReplyStatus }) });
    await waitFor(() => expect(result.current.get(agentId(other))).toEqual({ state: 'ok' }));
    expect(readReplyStatus.mock.calls.map(([payload]) => payload)).toEqual([{ sessionId: alive.sessionId }, { sessionId: other.sessionId }]);
    expect(result.current.get(agentId(gone))?.state).toBe('skipped');
  });

  it('a refusal of the route is the reason of that session only', async () => {
    const readReplyStatus = vi.fn<FeedActions['readReplyStatus']>(async ({ sessionId }) => {
      if (sessionId === alive.sessionId) {
        throw new Error('The session is unknown. Reload the list.');
      }
      return statusFixture();
    });
    const { result } = renderHook(() => useRecipientChecks([alive, other]), { wrapper: wrapper({ readReplyStatus }) });
    await waitFor(() => expect(result.current.get(agentId(other))).toEqual({ state: 'ok' }));
    expect(result.current.get(agentId(alive))).toEqual({ state: 'skipped', reason: 'Its transport could not be checked: The session is unknown. Reload the list.' });
  });

  it('keeps at most 2 reads in flight', async () => {
    let inFlight = 0;
    let peak = 0;
    const readReplyStatus = vi.fn<FeedActions['readReplyStatus']>(async () => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return statusFixture();
    });
    const many = [row({}), row({}), row({}), row({}), row({})];
    const { result } = renderHook(() => useRecipientChecks(many), { wrapper: wrapper({ readReplyStatus }) });
    await waitFor(() => expect(result.current.get(agentId(many[4]!))).toEqual({ state: 'ok' }));
    expect(peak).toBe(2);
  });

  it('says how to wire the page when the action is not passed (no page around the hook)', async () => {
    const { result } = renderHook(() => useRecipientChecks([alive]));
    await waitFor(() => expect(result.current.get(agentId(alive))).toMatchObject({ state: 'skipped', reason: expect.stringMatching(/does not run \$actions\.readReplyStatus/) }));
  });

  it('drops the answer that arrives after the unmount (no state update, no later read)', async () => {
    let release: () => void = () => undefined;
    const readReplyStatus = vi.fn<FeedActions['readReplyStatus']>(() => new Promise((resolve) => (release = () => resolve(statusFixture()))));
    const many = [alive, other, row({})];
    const { unmount } = renderHook(() => useRecipientChecks(many), { wrapper: wrapper({ readReplyStatus }) });
    await waitFor(() => expect(readReplyStatus).toHaveBeenCalledTimes(2));
    unmount();
    release();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(readReplyStatus).toHaveBeenCalledTimes(2);
  });
});
