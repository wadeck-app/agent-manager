/**
 * @fork
 * @upstream FoldedTextDisplay
 * @lacks line clamping with dynamic expansion; dsl-ui Text has no truncate-to-N-lines prop with show-more toggle, only single-line truncate
 * @considered Text, Collapsible
 */

import type { ReactNode } from 'react';

export interface FoldedTextForkProps {
  text: ReactNode;
  /** Text longer than this is folded */
  foldAt: number;
  /** Whether the text is currently expanded */
  open: boolean;
  /** Additional line rendered under the text (e.g., action result) */
  line?: string | undefined;
}

/** Text that folds to two lines when it exceeds (the toggle is a dsl-ui button of the caller) a character count. */
export function FoldedTextFork({ text, foldAt, open, line }: FoldedTextForkProps) {
  const textLength = typeof text === 'string' ? text.length : String(text).length;
  const isFolded = textLength > foldAt;

  return (
    <>
      <span data-folded={isFolded && !open ? 'true' : 'false'} className={isFolded && !open ? 'line-clamp-2' : ''}>
        {text}
      </span>
      {line === undefined ? null : (
        <span data-action-result="" className="mt-0.5 block text-am-xs">
          {line}
        </span>
      )}
    </>
  );
}
