import { formatDuration } from './format.js';
import type { ToolCall } from './grouping.js';
import { LOG_META } from './sizes.js';
import { ToolInput } from './ToolInput.js';
import { ToolResult } from './ToolResult.js';

/** "3.2 s" for a finished call, empty while running or when the transcript has no time. */
export function durationText(call: ToolCall): string {
  return call.durationMs === undefined ? '' : formatDuration(call.durationMs);
}

/** What a tool call shows when opened: the input and the output (a preview when the log shortened it: one click on the note shows the whole). */
export function ToolBody({ call }: { call: ToolCall }) {
  return (
    <div className="flex flex-col gap-2">
      {call.orphan === true ? <p className={`${LOG_META} text-muted`}>The call itself is not in the loaded entries: only its result is shown.</p> : null}
      <ToolInput call={call} />
      {call.status === 'running' ? (
        <p className={`${LOG_META} text-muted`}>Running, no result yet.</p>
      ) : call.resultPreview !== undefined && call.resultPreview !== '' ? (
        <ToolResult call={call} text={call.resultPreview} />
      ) : (
        <p className={`${LOG_META} text-muted`}>{call.status === 'unknown' ? 'No result was seen for this call.' : 'No text output.'}</p>
      )}
      {call.resultImages !== undefined && call.resultImages.length > 0 ? <p className={`${LOG_META} text-muted`}>{call.resultImages.length} image(s) in the result, not shown.</p> : null}
    </div>
  );
}
