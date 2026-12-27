import { Text } from '@wadeck-app/dsl-ui';

/** Small text above a list: where it comes from. */
export function ListCaption({ children }: { children: string }) {
  return <Text text={children} tone="muted" size="xs" weight="medium" />;
}
