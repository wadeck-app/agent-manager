import { HorizontalStack, Icon, Text, Tooltip, VerticalStack, type BackgroundTaskDto } from '#dsl-components/detail/deps.js';

/** What the tooltip of every row says: the transcript is the only source, and it holds no state. */
export const NOT_SEEN_FINISHED_TIP = 'Not seen finished: no completion notice was found in the transcript; the task may still run or its notice was not written.';

const pad = (value: number): string => String(value).padStart(2, '0');

/** "started 14:05" in the local time zone. */
export function startedText(at: number): string {
  const date = new Date(at);
  return `started ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function BackgroundTaskRow({ task }: { task: BackgroundTaskDto }) {
  return (
    <Tooltip content={`${task.summary}. ${NOT_SEEN_FINISHED_TIP}`} side="left" describe={false}>
      <VerticalStack as="li" gap="gap-0.5" paddingX="sm" paddingY="sm" data-background-task={task.id}>
        <HorizontalStack gap="gap-2" align="items-center">
          <Icon name="loader-circle" size="sm" />
          <Text text={task.name} weight="medium" truncate />
          {task.startedAt === undefined ? null : <Text text={startedText(task.startedAt)} tone="muted" size="xs" tabular />}
        </HorizontalStack>
        <Text text={task.summary} tone="muted" size="xs" mono wrap="anywhere" />
      </VerticalStack>
    </Tooltip>
  );
}
