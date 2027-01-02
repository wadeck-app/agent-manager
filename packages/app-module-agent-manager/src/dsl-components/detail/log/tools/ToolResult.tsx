import { VerticalStack } from '@wadeck-app/dsl-ui';
import { formatBytes } from '../frame/format.js';
import type { ToolCall } from '../rows/grouping.js';
import { ShortenedNote } from '../body/ShortenedNote.js';
import { ToolOutput } from './ToolOutput.js';
import { useFullEntry } from '../body/useFullEntry.js';

/**
 * The output of a finished tool call. The log keeps a preview of it (`resultPreviewTruncated`): the note "Shortened: show the full output" fetches the whole
 * output and shows it in place.
 */
export function ToolResult({ call, text }: { call: ToolCall; text: string }) {
  const state = useFullEntry(call);
  const full = state.shown && state.full?.kind === 'tool-call' && state.full.resultPreview !== undefined ? state.full : undefined;
  const shownText = full?.resultPreview ?? text;
  const stillCut =
    full?.resultPreviewTruncated === true && state.limits !== undefined
      ? `Still shortened: the log serves at most ${state.limits.resultChars} characters of an output${call.resultBytes === undefined ? '' : `, this one is ${formatBytes(call.resultBytes)}`}. Read the transcript file for the rest.`
      : undefined;
  return (
    <VerticalStack gap="gap-1">
      <ToolOutput text={shownText} {...(call.resultBytes === undefined ? {} : { bytes: call.resultBytes })} />
      {call.resultPreviewTruncated === true ? <ShortenedNote state={state} what="output" stillCut={stillCut} /> : null}
    </VerticalStack>
  );
}
