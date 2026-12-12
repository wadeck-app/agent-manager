import { Badge, Banner, ButtonAction, Divider, HorizontalStack, IconButton, Popover, Switch, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { ChatLayoutChoices } from '../deps.js';
import { useFilterSummary } from './filterSummary.js';
import { hiddenSentence, NAME } from './filterNames.js';
import { LOG_CATEGORIES, useLogFilters } from './logFilters.js';

/**
 * The filter button of the header (top right, next to the other actions of the open agent) and its popup: one switch per family of the log (hooks, tool calls, thinking, queue lines,
 * agent messages) with the number of entries among the loaded ones, "Reset filters", and "Show the filter bar" (the same switches as a bar above the log, off by
 * default). The button carries the number of entries the filters hide, so a log that looks short is never a silent filter. It shares its choices with the log
 * (useLogFilters): a switch here changes the log at once.
 */
export function LogFilterMenu({ sessionId }: { sessionId: string }) {
  const feed = useLogFilters();
  const summary = useFilterSummary(sessionId);
  const hidden = summary?.hiddenTotal ?? 0;
  const label = hidden > 0 ? `Log filters, ${hidden} ${hidden === 1 ? 'entry' : 'entries'} hidden` : 'Log filters';
  const tip =
    summary === undefined ? 'Filter the log (it is loading)' : hidden > 0 ? `Filter the log. Hidden: ${hiddenSentence(summary.hidden)}` : 'Filter the log: nothing is hidden';
  return (
    <Popover
      ariaLabel="Log filters"
      side="bottom"
      align="end"
      trigger={
        // The button comes first: the popover marks the first control of its trigger as the one that opens it.
        <HorizontalStack gap="gap-1" align="items-center">
          <IconButton tooltip={tip} icon="list-checks" aria-label={label} />
          {hidden > 0 ? <Badge label={hidden} variant="primary" size="xs" data={{ 'filter-badge': true }} /> : null}
        </HorizontalStack>
      }
    >
      <VerticalStack gap="gap-2">
        <Text text="Show in the log" size="xs" weight="semibold" tone="muted" block />
        <VerticalStack role="group" ariaLabel="Show in the log" gap="gap-1">
          {LOG_CATEGORIES.map((category) => (
            <HorizontalStack key={category} data-filter-row={category} justify="justify-between" align="items-center" gap="gap-2">
              <Switch size="sm" label={NAME[category].label} checked={feed.prefs[category]} onChange={(on) => feed.change({ [category]: on })} />
              {/* Beside the popup (left of the count), not above it: a tooltip on top would cover the row over it. */}
              <Tooltip side="left" content={`${summary?.counts[category] ?? 'No'} ${NAME[category].plural} in the loaded entries`}>
                <Text text={summary === undefined ? '-' : String(summary.counts[category])} size="xs" tone="muted" tabular />
              </Tooltip>
            </HorizontalStack>
          ))}
        </VerticalStack>
        <Divider />
        <Text text="Tool calls" size="xs" weight="semibold" tone="muted" block />
        <VerticalStack data-grouping-row="" gap="gap-0.5">
          <Switch size="sm" label="Group consecutive calls" checked={feed.grouped} onChange={feed.setGrouped} />
          <VerticalStack indent={8}>
            <Text text={feed.grouped ? 'On: a run of tool calls or agent calls is one row' : 'Off: one row per tool call or agent call'} size="xs" tone="muted" />
          </VerticalStack>
        </VerticalStack>
        <Divider />
        <ButtonAction
          variant="secondary"
          size="sm"
          label="Reset filters"
          disabled={feed.isDefault}
          {...(feed.isDefault ? { disabledReason: 'The filters are at their defaults' } : {})}
          onClick={feed.reset}
        />
        <VerticalStack gap="gap-0.5">
          <Switch size="sm" label="Show the filter bar" checked={feed.showBar} onChange={feed.setShowBar} />
          <VerticalStack indent={8}>
            <Text text="The same switches as a bar above the log" size="xs" tone="muted" />
          </VerticalStack>
        </VerticalStack>
        <Divider />
        <VerticalStack data-chat-section="" gap="gap-0.5">
          <Text text="Chat layout" size="xs" weight="semibold" tone="muted" block />
          <ChatLayoutChoices name="log-chat-layout" />
        </VerticalStack>
        {feed.problem === '' ? null : (
          <Banner variant="warning" announce="alert">
            {feed.problem}
          </Banner>
        )}
      </VerticalStack>
    </Popover>
  );
}
