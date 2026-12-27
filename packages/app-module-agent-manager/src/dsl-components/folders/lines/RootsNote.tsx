import { Banner } from '@wadeck-app/dsl-ui';

/** What the server says about the roots (none yet, a configured one that is gone): shown above the list, never swallowed. */
export function RootsNote({ note }: { note: string }) {
  return note === '' ? null : <Banner variant="warning">{note}</Banner>;
}
