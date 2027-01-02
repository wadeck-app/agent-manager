import { HorizontalStack, Tag, Tooltip } from '@wadeck-app/dsl-ui';

export interface GrantSummaryProps {
  categories: readonly string[];
  /** "once", "30 min". */
  duration: string;
  /** Who gets it: "3 sessions", or the name of the one session. */
  target: string;
  /** More about the target (the folder of a single session), in a tooltip. */
  targetTip?: string;
  /** The sentence a screen reader reads (the chips alone say nothing of how they relate). */
  sentence: string;
}

/** The three facts of a grant on one line, no sentence: the categories, the duration, who gets it. Shared by the Add bypass dialogs of one session and of a batch. */
export function GrantSummary({ categories, duration, target, targetTip, sentence }: GrantSummaryProps) {
  const targetTag = <Tag label={target} color="blue" />;
  return (
    <HorizontalStack gap="gap-1" wrap role="group" ariaLabel={sentence}>
      {categories.map((name) => (
        <Tag key={name} label={name} color="yellow" />
      ))}
      <Tag label={duration} />
      {targetTip === undefined ? targetTag : <Tooltip content={targetTip}>{targetTag}</Tooltip>}
    </HorizontalStack>
  );
}
