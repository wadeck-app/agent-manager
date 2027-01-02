import { Banner, ButtonAction, type BannerVariant } from '@wadeck-app/dsl-ui';
import { useState, type ReactNode } from 'react';
import { BannerDetails } from './BannerDetails.js';
import { prose } from '#dsl-components/logic/log/prose.js';
import { FoldedTextFork } from '#dsl-forks/FoldedTextFork.js';

/** A text longer than this is folded to two lines behind "Show more". */
export const FOLD_AT = 150;

export interface FoldedBannerProps {
  variant: BannerVariant;
  text: string;
  /** The action that can fix it ("Retry"), rendered at the end. */
  action?: ReactNode;
  /** What the last run of the action said ("Checked 12:00:01: still failing: ..."), shown under the text. */
  line?: string | undefined;
  /** Lines shown under the text ("What the terminal shows"). */
  details?: string[] | undefined;
}

/**
 * A Banner for a text that can be long (the reason and the fix of a transport, a refusal of the daemon): the text is made a sentence (`prose`), and when it is
 * long it shows two lines with "Show more" / "Show less", so two such banners never eat the log. The whole text is always one click away, never cut.
 */
export function FoldedBanner({ variant, text, action, line, details }: FoldedBannerProps) {
  const [open, setOpen] = useState(false);
  const sentence = prose(text);
  const long = sentence.length > FOLD_AT;
  return (
    <Banner
      variant={variant}
      action={
        <>
          {long ? (
            <ButtonAction variant="link" underline="always" size="xs" ariaExpanded={open} onClick={() => setOpen(!open)} label={open ? 'Show less' : 'Show more'} />
          ) : null}
          {action}
        </>
      }
    >
      <FoldedTextFork text={sentence} foldAt={FOLD_AT} open={open} line={line} />
      <BannerDetails lines={details} />
    </Banner>
  );
}
