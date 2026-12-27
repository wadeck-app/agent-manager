import { Collapsible, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { sessionsOf } from './batchBypass.js';

/** The names of the selected sessions: listed up to 5, behind a collapsible (titled with the count) above. */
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
  // Up to 5 the names alone: the title of the dialog already says how many.
  if (names.length <= 5) {
    return list;
  }
  return <Collapsible title={sessionsOf(names.length)}>{list}</Collapsible>;
}
