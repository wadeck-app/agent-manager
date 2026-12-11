import type { BackgroundTasksState } from '../deps.js';
import { BackgroundTaskRow } from './BackgroundTaskRow.js';

const SECTION = 'flex flex-col gap-1 border-t border-border py-2';

/** The accessible name of the collapsed rail item and the tooltip of its number. */
export function backgroundLabel(count: number): string {
  return `${count} background task${count === 1 ? '' : 's'} not seen finished`;
}

/**
 * "Background tasks (N)" under the sub-agents: the Bash (run_in_background) and Monitor calls whose completion notice is not in the transcript. Never "running":
 * nothing proves it (no pid, no state file), so each row says "not seen finished" in its tooltip. Nothing is drawn while loading or when there is none; a failure
 * is shown with its text (never an empty list), and a note says when older tasks could not be checked.
 */
export function BackgroundTasks({ state }: { state: BackgroundTasksState }) {
  if (state.status === 'loading') {
    return null;
  }
  if (state.status === 'failed') {
    return (
      <p role="alert" className="border-t border-border px-3 py-2 text-xs text-warning-text">
        Background tasks could not be read: {state.text}
      </p>
    );
  }
  if (state.tasks.length === 0 && state.note === '') {
    return null;
  }
  return (
    <section aria-label="Background tasks" className={SECTION}>
      <h4 className="px-3 text-xs font-medium text-content">Background tasks ({state.tasks.length})</h4>
      {state.note === '' ? null : <p className="px-3 text-xs text-warning-text">{state.note}</p>}
      <ul className="flex flex-col">
        {state.tasks.map((task) => (
          <BackgroundTaskRow key={task.id} task={task} />
        ))}
      </ul>
    </section>
  );
}
