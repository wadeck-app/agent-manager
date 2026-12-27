import { Text } from '@wadeck-app/dsl-ui';

/** More subfolders exist than the server sends: said, with what to do. */
export function TruncatedLine({ limit }: { limit: number }) {
  return <Text text={`Only the first ${limit} folders are listed. Type more of the name in the filter, or type the path in the Folder field.`} tone="muted" size="xs" live data={{ truncated: '' }} />;
}
