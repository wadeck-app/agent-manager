import { useEffect, useMemo, useRef } from 'react';
import type { BackgroundTaskDto } from '#dsl-components/detail/deps.js';
import { useGuardrailsFeed, type BackgroundTasksSourceValue } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';

export type BackgroundTasksState =
  | { status: 'loading' }
  | { status: 'ready'; tasks: BackgroundTaskDto[]; note: string }
  | { status: 'failed'; text: string };

const failed = (text: string): BackgroundTasksState => ({ status: 'failed', text });

/** The state of one answer of the `backgroundTasks` source. An answer without session id is the route's own failure served as data (`inlineErrors`): it carries `errorText`. */
function stateOf(body: BackgroundTasksSourceValue, sessionId: string): BackgroundTasksState {
  if (!body.ok) {
    return typeof body.errorText === 'string' && body.errorText !== '' ? failed(body.errorText) : failed('The answer of the route says it failed and does not say why. Reload the page; report it when it persists.');
  }
  // The source follows the session of the URL: right after the selection changes, the answer on hand is the previous session's, which is `loading` here.
  if (typeof body.sessionId === 'string' && body.sessionId.toLowerCase() !== sessionId.toLowerCase()) {
    return { status: 'loading' };
  }
  if (!Array.isArray((body as { tasks?: unknown }).tasks)) {
    return failed('The answer of the route has no task list. Reload the page; report it when it persists.');
  }
  return { status: 'ready', tasks: body.tasks, note: body.note };
}

/**
 * The background tasks of one session that were not seen finished: the page source `backgroundTasks` (GET /sessions/{session}/background-tasks, read at mount, when
 * the session of the URL changes and when asked), nothing here requests. It is asked again each time `refreshKey` changes (the cursor of the log: it moves when the
 * log poll brings new entries, so a task started or ended meanwhile shows up); the first value of the key is not a change (the source loads by itself). The last
 * answer stays on screen while the next one loads (no flicker); a failure replaces it with its text, never an empty list.
 */
export function useBackgroundTasks(sessionId: string, refreshKey: string | null): BackgroundTasksState {
  const { backgroundTasks, refresh } = useGuardrailsFeed();
  const seen = useRef(refreshKey);
  useEffect(() => {
    const previous = seen.current;
    seen.current = refreshKey;
    if (previous !== null && refreshKey !== null && previous !== refreshKey) {
      refresh('backgroundTasks');
    }
  }, [refreshKey, refresh]);
  return useMemo(() => (backgroundTasks === undefined ? { status: 'loading' } : stateOf(backgroundTasks, sessionId)), [backgroundTasks, sessionId]);
}
