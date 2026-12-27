import { Badge } from '@wadeck-app/dsl-ui';
import { harnessChip } from '../model/harness.js';

/** The program and its version in a few characters ("CCv2.1.325"); the full name is in the tooltip. */
export function HarnessChip({ harness }: { harness: string }) {
  const { short, full } = harnessChip(harness);
  return <Badge label={short} ariaLabel={full} tone="subtle" focusable title={`${full}, the program this session runs under.`} />;
}
