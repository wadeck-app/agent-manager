import { ButtonAction, HorizontalStack, Section, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { groupReasons, visibleReasonGroups } from '#dsl-components/logic/forms/adoptSwitch.js';
import { prose } from '#dsl-components/logic/log/prose.js';

/** How many reasons are listed before "Show N more": the first ones are the ones to read, the rest is one click away. */
export const VISIBLE_REASONS = 3;

/**
 * The reasons a hand-over is not free, grouped by kind: a title with a count and one line saying what the hand-over does to that kind, then the details (at most
 * VISIBLE_REASONS in all until the user asks for the rest).
 */
export function ReasonList({ reasons }: { reasons: readonly string[] }) {
  const [all, setAll] = useState(false);
  // A group none of whose reasons is listed yet has no heading either (a title with nothing under it reads as broken); "Show N more" brings it.
  const groups = visibleReasonGroups(groupReasons(reasons), all ? Number.POSITIVE_INFINITY : VISIBLE_REASONS);
  const hidden = Math.max(0, reasons.length - VISIBLE_REASONS);
  return (
    <VerticalStack gap="gap-3">
      {groups.map(({ group, shown }) => (
        <Section key={group.kind} level={3} title={group.title} count={group.reasons.length} hint={group.consequence}>
          <VerticalStack as="ul" gap="gap-0.5">
            {shown.map((reason) => (
              <VerticalStack as="li" key={reason}>
                {prose(reason)}
              </VerticalStack>
            ))}
          </VerticalStack>
        </Section>
      ))}
      {hidden > 0 ? (
        <HorizontalStack>
          <ButtonAction variant="link" underline="always" size="md" ariaExpanded={all} onClick={() => setAll(!all)} label={all ? 'Show fewer details' : `Show ${hidden} more`} />
        </HorizontalStack>
      ) : null}
    </VerticalStack>
  );
}
