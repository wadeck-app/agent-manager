import { Text } from '@wadeck-app/dsl-ui';

/** "Nothing here", said, with the next step when there is one. Text only: a sentence assembled from parts is passed as strings, joined here. */
export function EmptyLine({ children }: { children: string | number | ReadonlyArray<string | number> }) {
  const text = Array.isArray(children) ? children.join('') : String(children);
  return <Text text={text} tone="muted" size="sm" live />;
}
