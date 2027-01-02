import { ButtonAction, HorizontalStack, ListRow, Progress, Text, Tooltip, VerticalStack, useDateFormat } from '@wadeck-app/dsl-ui';
import { SubagentStatusIcon } from './SubagentStatusIcon.js';
import { SubagentTip } from './SubagentTip.js';
import { MoreButtons } from '../body/MoreButtons.js';
import { buildTimeline, elapsedMs, formatElapsed, STATUS_LOOK, type SubagentStatus } from './subagentModel.js';
import type { SubagentContentProps, TimelineOrder } from './subagentTypes.js';
import { useCapped } from '../body/useCapped.js';

const ROWS = 150;

// The icon, the name (5 shares), the bar (7 shares) and the time worked keep their track, so the bars line up from one row to the next.
const COLUMNS = [
  { min: 1, max: 1 },
  { min: 0, max: 5, unit: 'fr' },
  { min: 0, max: 7, unit: 'fr' },
  { min: 4, max: 4 },
] as const;

const BAR_VARIANT: Record<SubagentStatus, 'warning' | 'success' | 'danger' | 'muted'> = { active: 'warning', finished: 'success', failed: 'danger', idle: 'muted', unknown: 'muted' };

/** A bar of 0 width would be an empty span (reported by Progress): it keeps a sliver so that its place on the axis still shows. */
const MIN_BAR_PCT = 0.5;

/**
 * The timeline: one bar per sub-agent on a common time axis (start to end, "now" for an active one): what ran at the same time and for how long, at a glance.
 * The bars are drawn with the status colour and the row carries the status icon, so colour is not the only signal. Most recent on top by default, by the same key as the Summary: the last activity (end time, else last write, else start).
 * The axis anchor ("10:12 ... now") sits at the end the most recent sub-agent is at, and is a button that reverses the order: with the most recent on top
 * it is above the rows, with the oldest on top it is below them. The earliest clock is at its left, "now" (or the last clock) at its right.
 */
export function SubagentTimeline({ items, now, selectedId, onSelect, order, onOrder }: SubagentContentProps & { order: TimelineOrder; onOrder: (next: TimelineOrder) => void }) {
  const formatter = useDateFormat();
  // "10:42" in the locale of the app, no seconds.
  const clock = (at: number): string => formatter.intl({ hour: '2-digit', minute: '2-digit' }).format(at);
  const timeline = buildTimeline(items, now, order);
  const capped = useCapped(timeline.bars, ROWS);
  if (timeline.bars.length === 0) {
    return (
      <VerticalStack paddingX="md" paddingY="sm">
        <Text text={items.length === 0 ? 'No sub-agent with this status.' : 'No start time is known for these sub-agents.'} size="xs" tone="muted" />
      </VerticalStack>
    );
  }
  const recentFirst = order === 'recent';
  const label = `Sort order: ${recentFirst ? 'most recent first' : 'oldest first'}, activate to reverse`;
  const anchor = (
    <HorizontalStack justify="justify-between" align="items-center" gap="gap-2">
      <Text text={clock(timeline.from)} size="xs" tone="muted" tabular />
      <Tooltip content={`${recentFirst ? 'Most recent first' : 'Oldest first'}, by last activity (end time, else last write, else start), like the Summary. Click to reverse the order.`} side="left">
        <ButtonAction variant="secondary" size="xs" ariaLabel={label} label={items.some((item) => item.status === 'active') ? 'now' : clock(timeline.to)} icon={recentFirst ? 'arrow-down' : 'arrow-up'} onClick={() => onOrder(recentFirst ? 'oldest' : 'recent')} />
      </Tooltip>
    </HorizontalStack>
  );
  return (
    <VerticalStack gap="gap-1" paddingX="sm" paddingY="sm">
      <Text text={`${timeline.bars.length} sub-agents, up to ${timeline.peak} at once`} size="xs" tone="muted" block />
      {recentFirst ? anchor : null}
      <VerticalStack as="ul" gap="gap-0.5">
        {capped.shown.map(({ item, left, width }) => {
          const elapsed = elapsedMs(item, now);
          const elapsedText = elapsed === undefined ? '' : formatElapsed(elapsed);
          // The span stays inside the axis and is never empty (Progress reports an empty span).
          const start = Math.min(left, 100 - MIN_BAR_PCT);
          const end = Math.min(100, start + Math.max(width, MIN_BAR_PCT));
          return (
            <VerticalStack as="li" key={item.dto.agentId}>
              <SubagentTip item={item} now={now}>
                <ListRow selected={selectedId === item.dto.agentId} ariaLabel={[item.title, elapsedText, STATUS_LOOK[item.status].label].filter((part) => part !== '').join(', ')} onClick={() => onSelect(item.dto.agentId)}>
                  <HorizontalStack columns={COLUMNS} gap="gap-2" align="items-center">
                    <SubagentStatusIcon status={item.status} />
                    <Text text={item.title} truncate />
                    <Progress size="sm" variant={BAR_VARIANT[item.status]} max={100} from={start} value={end} />
                    <Text text={elapsedText} size="xs" tone="muted" tabular wrap="never" />
                  </HorizontalStack>
                </ListRow>
              </SubagentTip>
            </VerticalStack>
          );
        })}
        <MoreButtons hidden={capped.hidden} step={ROWS} onMore={capped.more} onAll={capped.all} />
      </VerticalStack>
      {recentFirst ? null : anchor}
      {timeline.undated > 0 ? <Text text={`${timeline.undated} without a known start are not drawn.`} size="xs" tone="muted" block /> : null}
    </VerticalStack>
  );
}
