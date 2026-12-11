import { useEffect, useState } from 'react';
import type { BackgroundTaskDto, BackgroundTasksResponse } from '../shared.js';
import { requestJson } from './http.js';

export type BackgroundTasksState =
  | { status: 'loading' }
  | { status: 'ready'; tasks: BackgroundTaskDto[]; note: string }
  | { status: 'failed'; text: string };

/**
 * The background tasks of one session that were not seen finished (GET /sessions/:id/background-tasks). Read again each time `refreshKey` changes (the cursor
 * of the log: it moves when the log poll brings new entries, so a task started or ended meanwhile shows up). The last answer stays on screen while the next
 * one loads (no flicker); a failure replaces it with its text, never an empty list.
 */
export function useBackgroundTasks(sessionId: string, refreshKey: string | null): BackgroundTasksState {
  const [state, setState] = useState<BackgroundTasksState>({ status: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    void requestJson<BackgroundTasksResponse>(`/sessions/${encodeURIComponent(sessionId)}/background-tasks`, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) {
        return;
      }
      if (!result.ok) {
        setState({ status: 'failed', text: result.text });
      } else if (!Array.isArray((result.value as { tasks?: unknown }).tasks) && result.value.ok) {
        setState({ status: 'failed', text: 'The answer of the route has no task list. Reload the page; report it when it persists.' });
      } else if (!result.value.ok) {
        const { message, hint } = result.value.error;
        setState({ status: 'failed', text: `${message}. ${hint}` });
      } else {
        setState({ status: 'ready', tasks: result.value.tasks, note: result.value.note });
      }
    });
    return () => controller.abort();
  }, [sessionId, refreshKey]);
  return state;
}
