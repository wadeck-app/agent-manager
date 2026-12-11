import { Divider, HorizontalStack, ScrollArea, Text, ToggleButton, Tooltip } from '@wadeck-app/dsl-ui';
import { hiddenSentence, NAME } from './filterNames.js';
import { LOG_CATEGORIES, type Filtered, type LogFiltersFeed } from './logFilters.js';

/** The row of toggles of the bar: one per family with its count among the loaded entries, and the total hidden at the right. The row scrolls sideways when it does not fit. */
export function FilterToggles({ feed, filtered }: { feed: LogFiltersFeed; filtered: Filtered }) {
  const toggles = LOG_CATEGORIES.map((category) => {
    const on = feed.prefs[category];
    const count = filtered.counts[category];
    return (
      <Tooltip key={category} content={`${on ? 'Hide' : 'Show'} ${NAME[category].plural}: ${count} in the loaded entries`}>
        <ToggleButton size="sm" label={`${NAME[category].label} ${count}`} checked={on} onChange={(checked) => feed.change({ [category]: checked })} />
      </Tooltip>
    );
  });
  const marker =
    filtered.hiddenTotal > 0
      ? [
          <Tooltip key="hidden" content={`Hidden by the filters: ${hiddenSentence(filtered.hidden)}`}>
            <Text text={`${filtered.hiddenTotal} hidden`} tone="muted" size="xs" tabular data={{ 'hidden-marker': '' }} />
          </Tooltip>,
        ]
      : [];
  return (
    <>
      <ScrollArea axis="horizontal">
        <HorizontalStack role="group" ariaLabel="Show in the log" gap="gap-1" paddingX="md" paddingY="sm" itemSizes={[...toggles.map(() => 'auto' as const), ...marker.map(() => 'end' as const)]}>
          {[...toggles, ...marker]}
        </HorizontalStack>
      </ScrollArea>
      <Divider />
    </>
  );
}
