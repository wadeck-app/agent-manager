import { CopyButton, HorizontalStack, Text, Tooltip } from '@wadeck-app/dsl-ui';

/** The session id (short, the full one in the tooltip and in the copy) with the name of the registry. */
export function SessionIdChip({ sessionId, name }: { sessionId: string; name: string }) {
  return (
    <HorizontalStack as="span" gap="gap-0.5" align="items-center">
      <Tooltip content={`Session ${sessionId}, named "${name}" in the registry.`}>
        <Text text={sessionId.slice(0, 8)} mono focusable />
      </Tooltip>
      <CopyButton iconOnly text={sessionId} label="Copy the session id" />
    </HorizontalStack>
  );
}
