import { Spinner } from '@wadeck-app/dsl-ui';

/** A line that tells the list is being read. */
export function LoadingLine({ what }: { what: string }) {
  return <Spinner size="sm" label={what} />;
}
