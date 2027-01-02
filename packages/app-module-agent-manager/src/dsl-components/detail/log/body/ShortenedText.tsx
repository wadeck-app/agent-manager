import { useContext, useEffect, useRef, type ReactNode } from 'react';
import { Portal } from '@wadeck-app/dsl-ui';
import { type LogEntry } from '#dsl-components/detail/deps.js';
import { ClampFooterContext } from './ClampFooterContext.js';
import { formatBytes } from '../frame/format.js';
import { ShortenedNote } from './ShortenedNote.js';
import { useFullEntry } from './useFullEntry.js';

/** The entries whose text the log route cuts at `limits.textChars`. */
export type TextEntry = Extract<LogEntry, { kind: 'user-prompt' | 'compact-summary' | 'assistant-text' | 'thinking' }>;

/**
 * The text of a message, thinking block or prompt. When the log shortened it, the note "Shortened: show the full text" sits right under it, and one click swaps
 * the whole text in (drawn by `render`, the same way as the preview).
 */
export function ShortenedText({ entry, render }: { entry: TextEntry; render: (text: string) => ReactNode }) {
  const state = useFullEntry(entry);
  const clamp = useContext(ClampFooterContext);
  const setClampOpen = clamp?.setOpen;
  const shown = state.shown;
  // The whole text must be seen, not cut again to a few lines by the layout: it opens the clamp (and folding back closes it).
  const wasShown = useRef(false);
  useEffect(() => {
    if (shown !== wasShown.current) {
      wasShown.current = shown;
      setClampOpen?.(shown);
    }
  }, [shown, setClampOpen]);
  const full = state.shown && state.full !== undefined && state.full.kind === entry.kind ? (state.full as TextEntry) : undefined;
  const text = full?.text ?? entry.text;
  const stillCut =
    full?.textTruncated === true && state.limits !== undefined
      ? `Still shortened: the log serves at most ${state.limits.textChars} characters of a message, this one is ${formatBytes(entry.textBytes)}. Read the transcript file for the rest.`
      : undefined;
  const note = entry.textTruncated ? <ShortenedNote state={state} what="text" stillCut={stillCut} /> : null;
  return (
    <>
      {render(text)}
      {clamp === undefined || note === null ? note : <Portal container={clamp.footer}>{note}</Portal>}
    </>
  );
}
