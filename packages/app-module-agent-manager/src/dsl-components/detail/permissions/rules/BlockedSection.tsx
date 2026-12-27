import { Banner, CompactSelect, CopyButton, HorizontalStack, Section, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { blockedCountsText, BLOCKED_RANKINGS, BLOCKED_RANKING_LABEL, bypassCommand, isBlockedRanking, rankBlocks, readBlockedRanking, RECENT_WINDOW_TEXT, saveBlockedRanking, type AgentRow, type BlockedRanking } from '#dsl-components/detail/deps.js';
import type { SessionGrantsFeed } from '../grants/useSessionGrants.js';

const NO_BREAK_SPACE = String.fromCharCode(160);

/** "30 min" never breaks between the number and the unit (a no-break space): "min" alone on a second line says nothing. */
function keepMinutesTogether(text: string): string {
  return text.replaceAll(RECENT_WINDOW_TEXT, RECENT_WINDOW_TEXT.replaceAll(' ', NO_BREAK_SPACE));
}

/**
 * The Blocked part of the Permissions tab: the heading with its two counts (in total, in the last 30 min), the TOP 5 categories that blocked the session (the user picks the
 * ranking: the most blocked, or the ones blocked in the last 30 min; the choice is kept in this browser), a copy button per category, and a sentence with the number of the
 * others (not drawn here; the Guardrails page is linked at the top of the tab).
 */
export function BlockedSection({ session, view }: { session: AgentRow; view: SessionGrantsFeed['view'] }) {
  const blocks = session.guardrailBlocks;
  const [saved] = useState(readBlockedRanking);
  const [ranking, setRanking] = useState<BlockedRanking>(saved.ranking);
  const [problem, setProblem] = useState(saved.problem);
  const pick = (value: string): void => {
    if (isBlockedRanking(value)) {
      setRanking(value);
      setProblem(saveBlockedRanking(value));
    }
  };
  const ranked = blocks === undefined ? undefined : rankBlocks(blocks, ranking);
  return (
    <Section level={3} title="Blocked" icon="shield-alert" hint={keepMinutesTogether(blockedCountsText(blocks))}>
      <VerticalStack gap="gap-1.5">
        {blocks === undefined || ranked === undefined ? (
          <Text text="No guardrail blocked this session (the plugin has no counter for it)." size="xs" tone="muted" />
        ) : (
          <>
            <HorizontalStack gap="gap-1.5" align="items-center">
              <Text text="Top 5 by" size="xs" tone="muted" />
              <CompactSelect size="sm" ariaLabel="Rank the blocked categories" tooltip="Which categories the list shows first: the most blocked, or the ones blocked in the last 30 min" value={ranking} onChange={pick} options={BLOCKED_RANKINGS.map((value) => ({ value, label: BLOCKED_RANKING_LABEL[value] }))} />
            </HorizontalStack>
            {problem === '' ? null : (
              <Banner variant="warning" announce="alert">
                {problem}
              </Banner>
            )}
            {ranked.shown.length === 0 ? (
              <Text text={`No category was blocked ${ranked.scope}.`} size="xs" tone="muted" />
            ) : (
              <VerticalStack as="ul" ariaLabel={`Blocked by category, ${ranked.scope}`} gap="gap-0.5">
                {ranked.shown.map((item) => (
                  <HorizontalStack key={item.category} as="li" gap="gap-1" align="items-center" itemSizes={['flex', 'auto', 'auto']}>
                    <Text text={item.category} size="xs" truncate />
                    <Text text={String(item.count)} size="xs" tone="muted" tabular />
                    <CopyButton iconOnly text={bypassCommand(item.category)} label={`Copy ${bypassCommand(item.category)}: run it in this session yourself, the module grants nothing`} />
                  </HorizontalStack>
                ))}
              </VerticalStack>
            )}
            {ranked.hidden === 0 ? null : <Text text={`${ranked.hidden} more categor${ranked.hidden === 1 ? 'y' : 'ies'}`} size="xs" tone="muted" data={{ 'blocked-more': true }} />}
          </>
        )}
        {view?.session !== undefined && view.session.refusedCount > 0 ? <Text text={`${view.session.refusedCount} bypass request${view.session.refusedCount === 1 ? ' was' : 's were'} refused or ignored.`} size="xs" tone="muted" /> : null}
        {blocks?.timeout === true ? <Text text="Bypass requests are timed out for this session." size="xs" tone="warning" /> : null}
      </VerticalStack>
    </Section>
  );
}
