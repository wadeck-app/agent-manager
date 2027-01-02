import { CodeBlock, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { ToolCall } from '../rows/grouping.js';
import { ShortenedNote } from '../body/ShortenedNote.js';
import { useFullEntry } from '../body/useFullEntry.js';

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
      <VerticalStack gap="gap-1">
        <Text text="Input (shortened)" tone="muted" size="xs" />
        <CodeBlock text={`${preview}...`} wrap copyable={false} maxHeight="15rem" ariaLabel="Tool input" />
        <ShortenedNote state={state} what="input" />
      </VerticalStack>
    );
  }
  if (text !== '') {
    return (
      <VerticalStack gap="gap-1">
        <Text text={`Input${call.inputTruncated && preview === undefined ? ' (shortened)' : ''}`} tone="muted" size="xs" />
        <CodeBlock text={text} wrap maxHeight="15rem" copyLabel="Copy input" ariaLabel="Tool input" />
        {preview !== undefined ? <ShortenedNote state={state} what="input" stillCut={stillCut} /> : null}
      </VerticalStack>
    );
  }
  return call.inputSummary !== '' ? <Text text={`Input too large to show; summary: ${call.inputSummary}`} tone="muted" size="xs" /> : null;
}
