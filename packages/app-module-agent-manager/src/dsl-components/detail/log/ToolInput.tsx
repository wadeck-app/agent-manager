import { CopyButton } from '@wadeck-app/dsl-ui';
import type { ToolCall } from './grouping.js';
import { ShortenedNote } from './ShortenedNote.js';
import { LOG_META, LOG_MONO } from './sizes.js';
import { useFullEntry } from './useFullEntry.js';

const INPUT_BOX = `max-h-60 overflow-auto whitespace-pre-wrap break-words bg-surface-deeper rounded p-2 ${LOG_MONO}`;

/**
 * The input of a tool call. A large one reaches the page as its first 200 characters of raw JSON (`inputPreview`): shown as they are, followed by an ellipsis,
 * with the note "Shortened: show the full input" that fetches and shows the whole input in place.
 */
export function ToolInput({ call }: { call: ToolCall }) {
  const state = useFullEntry(call);
  const preview = call.inputTruncated ? call.inputPreview : undefined;
  const full = state.shown && state.full?.kind === 'tool-call' ? state.full : undefined;
  const source = full?.input ?? call.input;
  const text = Object.keys(source).length === 0 ? '' : JSON.stringify(source, null, 2);
  const stillCut = full?.inputTruncated === true && state.limits !== undefined ? `Still shortened: the log serves at most ${state.limits.inputChars} characters of an input. Read the transcript file for the rest.` : undefined;
  if (preview !== undefined && full === undefined) {
    return (
      <div className="flex flex-col gap-1">
        <span className={`${LOG_META} text-muted`}>Input (shortened)</span>
        <pre className={INPUT_BOX}>{preview}&hellip;</pre>
        <ShortenedNote state={state} what="input" />
      </div>
    );
  }
  if (text !== '') {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <span className={`${LOG_META} text-muted`}>Input{call.inputTruncated && preview === undefined ? ' (shortened)' : ''}</span>
          <CopyButton iconOnly text={text} label="Copy input" />
        </div>
        <pre className={INPUT_BOX}>{text}</pre>
        {preview !== undefined ? <ShortenedNote state={state} what="input" stillCut={stillCut} /> : null}
      </div>
    );
  }
  return call.inputSummary !== '' ? <p className={`${LOG_META} text-muted`}>Input too large to show; summary: {call.inputSummary}</p> : null;
}
