import { Banner, ButtonAction, type BannerVariant } from '@wadeck-app/dsl-ui';
import { useState, type ReactNode } from 'react';
import { prose } from '../logic/prose.js';

/** A text longer than this is folded to two lines behind "Show more". */
export const FOLD_AT = 150;

const TOGGLE = 'shrink-0 self-start';

export interface FoldedBannerProps {
  variant: BannerVariant;
  text: string;
  /** The action that can fix it ("Retry"), rendered at the end. */
  action?: ReactNode;
  /** What the last run of the action said ("Checked 12:00:01: still failing: ..."), shown under the text. */
  line?: string | undefined;
}

/**
 * A Banner for a text that can be long (the reason and the fix of a transport, a refusal of the daemon): the text is made a sentence (`prose`), and when it is
 * long it shows two lines with "Show more" / "Show less", so two such banners never eat the log. The whole text is always one click away, never cut.
 */
export function FoldedBanner({ variant, text, action, line }: FoldedBannerProps) {
  const [open, setOpen] = useState(false);
  const sentence = prose(text);
  const long = sentence.length > FOLD_AT;
  return (
    <Banner
      variant={variant}
      action={
        <>
          {long ? (
            <span className={TOGGLE}>
              <ButtonAction variant="link" underline="always" size="xs" ariaExpanded={open} onClick={() => setOpen(!open)} label={open ? 'Show less' : 'Show more'} />
            </span>
          ) : null}
          {action}
        </>
      }
    >
      <span data-folded={long && !open ? 'true' : 'false'} className={long && !open ? 'line-clamp-2' : ''}>
        {sentence}
      </span>
      {line === undefined ? null : (
        <span data-action-result="" className="mt-0.5 block text-xs">
          {line}
        </span>
      )}
    </Banner>
  );
}
