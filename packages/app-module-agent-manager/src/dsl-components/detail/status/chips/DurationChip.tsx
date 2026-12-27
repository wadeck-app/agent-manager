import { Badge } from '@wadeck-app/dsl-ui';
import { formatSpan } from '../model/format.js';

/** How long the session process has been running, since the start recorded in the registry. */
export function DurationChip({ durationMs }: { durationMs: number }) {
  const text = formatSpan(durationMs);
  return <Badge label={text} ariaLabel={`Running for ${text}`} tone="subtle" focusable title="Time since this session started, from the registry. After a resume the Claude Code status line can show a longer time (it restores the earlier clock)." />;
}
