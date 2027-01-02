import type { BackgroundTasksState } from './useBackgroundTasks.js';
import { Notice, Text, VerticalStack } from '#dsl-components/detail/deps.js';
import { BackgroundTaskRow } from './BackgroundTaskRow.js';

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
      <VerticalStack paddingX="md" paddingY="md" data-background-tasks-error="">
        <Notice label={`Background tasks could not be read: ${state.text}`} variant="danger" />
      </VerticalStack>
    );
  }
  if (state.tasks.length === 0 && state.note === '') {
    return null;
  }
  return (
    <VerticalStack
      ariaLabel="Background tasks"
      as="section"
      gap="gap-1"
      paddingY="md"
      paddingX="md"
    >
      <Text text={`Background tasks (${state.tasks.length})`} heading={4} size="xs" weight="medium" />
      {state.note === '' ? null : <Text text={state.note} tone="muted" size="xs" block />}
      <VerticalStack as="ul" gap="gap-0">
        {state.tasks.map((task) => (
          <BackgroundTaskRow key={task.id} task={task} />
        ))}
      </VerticalStack>
    </VerticalStack>
  );
}
