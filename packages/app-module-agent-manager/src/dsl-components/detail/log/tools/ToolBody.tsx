import { Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { formatDuration } from '../frame/format.js';
import type { ToolCall } from '../rows/grouping.js';
import { ToolInput } from './ToolInput.js';
import { ToolResult } from './ToolResult.js';

/** "3.2 s" for a finished call, empty while running or when the transcript has no time. */
export function durationText(call: ToolCall): string {
  return call.durationMs === undefined ? '' : formatDuration(call.durationMs);
}

/** What a tool call shows when opened: the input and the output (a preview when the log shortened it: one click on the note shows the whole). */
export function ToolBody({ call }: { call: ToolCall }) {
  return (
    <VerticalStack gap="gap-2">
      {call.orphan === true ? <Text text="The call itself is not in the loaded entries: only its result is shown." tone="muted" size="xs" /> : null}
      <ToolInput call={call} />
      {call.status === 'running' ? (
        <Text text="Running, no result yet." tone="muted" size="xs" />
      ) : call.resultPreview !== undefined && call.resultPreview !== '' ? (
        <ToolResult call={call} text={call.resultPreview} />
      ) : (
        <Text text={call.status === 'unknown' ? 'No result was seen for this call.' : 'No text output.'} tone="muted" size="xs" />
      )}
      {call.resultImages !== undefined && call.resultImages.length > 0 ? <Text text={`${call.resultImages.length} image(s) in the result, not shown.`} tone="muted" size="xs" /> : null}
    </VerticalStack>
  );
}
