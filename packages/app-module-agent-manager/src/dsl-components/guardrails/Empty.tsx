import { Text, VerticalStack } from '@wadeck-app/dsl-ui';

/** What an empty section says, with the reason (never a bare blank). */
export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <VerticalStack role="status" gap="gap-1" padding="md">
      <Text text={title} size="sm" weight="medium" />
      {hint === undefined ? null : <Text text={hint} size="sm" tone="muted" />}
    </VerticalStack>
  );
}
