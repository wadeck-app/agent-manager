import { ButtonAction } from '@wadeck-app/dsl-ui';
import { LOG_META } from './sizes.js';
import type { FullEntry } from './useFullEntry.js';

/** What a shortened entry holds: the word the button and the messages use ("the full text"). */
export type ShortenedWhat = 'text' | 'input' | 'output';

export interface ShortenedNoteProps {
  state: FullEntry;
  what: ShortenedWhat;
  /** Said under the button when even the full read is capped (the entry still carries its `*Truncated` flag): what is missing and where to read it. */
  stillCut?: string | undefined;
}

/**
 * The one wording of a shortened entry, on the entry itself: a link-style button "Shortened: show the full text" that fetches the whole content and swaps it in
 * place ("Show less" folds back), a loading state, and the failure with what to do (never silent; the next click asks again).
 */
export function ShortenedNote({ state, what, stillCut }: ShortenedNoteProps) {
  const label = state.loading ? `Loading the full ${what}` : state.shown ? 'Show less' : `Shortened: show the full ${what}`;
  return (
    <div className="flex flex-col items-start gap-0.5" data-shortened={what}>
      <ButtonAction variant="link" underline="always" size="xs" ariaExpanded={state.shown} loading={state.loading} onClick={state.toggle} label={label} />
      {state.error !== undefined ? (
        <p role="alert" className={`${LOG_META} text-hue-red`}>
          The full {what} could not be loaded: {state.error} Click again to retry.
        </p>
      ) : null}
      {state.shown && stillCut !== undefined ? <p className={`${LOG_META} text-muted`}>{stillCut}</p> : null}
    </div>
  );
}
