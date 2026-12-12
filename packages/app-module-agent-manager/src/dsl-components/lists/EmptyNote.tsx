import type { ReactNode } from 'react';
import { Text, VerticalStack } from '@wadeck-app/dsl-ui';

/** The message of an empty list or an empty filter, with what the user can do. */
export function EmptyNote({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <VerticalStack role="status" gap="gap-2" padding="md" align="items-start">
      <Text text={title} weight="medium" />
      {hint !== undefined ? <Text text={hint} tone="muted" /> : null}
      {action}
    </VerticalStack>
  );
}
