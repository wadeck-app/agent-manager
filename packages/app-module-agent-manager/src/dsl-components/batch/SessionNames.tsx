import { Collapsible, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { sessionsOf } from './batchBypass.js';

/** The names of the selected sessions: listed up to 5, behind a collapsible above. */
export function SessionNames({ names }: { names: readonly string[] }) {
  const list = (
    <VerticalStack as="ul" ariaLabel="Selected sessions" gap="gap-0.5">
      {names.map((name, index) => (
        // The same name may appear twice (two sessions of one folder): the index keeps the keys apart.
        <VerticalStack key={`${name}-${index}`} as="li" gap="gap-0">
          <Text text={name} size="sm" truncate />
        </VerticalStack>
      ))}
    </VerticalStack>
  );
  if (names.length <= 5) {
    return (
      <VerticalStack gap="gap-1">
        <Text text={sessionsOf(names.length)} size="sm" weight="medium" />
        {list}
      </VerticalStack>
    );
  }
  return <Collapsible title={sessionsOf(names.length)}>{list}</Collapsible>;
}
