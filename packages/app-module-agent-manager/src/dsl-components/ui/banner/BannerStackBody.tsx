import { ButtonAction, HorizontalStack, VerticalStack, Text } from '@wadeck-app/dsl-ui';
import { prose } from '#dsl-components/logic/log/prose.js';
import { Banner } from '@wadeck-app/dsl-ui';
import { BannerDetails } from './BannerDetails.js';
import { headlineOf, type StackedItem } from './bannerStackKit.js';

/** The one banner: the worst variant, the title of the first message and the count of the others, or every message whole when it is open. */
export function BannerStackBody({ entries, first, open, onToggle, run }: { entries: [string, StackedItem][]; first: [string, StackedItem]; open: boolean; onToggle: () => void; run: (id: string) => void }) {
  const [firstId, firstItem] = first;
  const more = entries.length - 1;
  const title = headlineOf(firstItem.text);
  // Something is hidden when there are other messages, or when the first has more to say than its title.
  const foldable = more > 0 || prose(firstItem.text) !== title || (firstItem.details?.length ?? 0) > 0;
  const variant = firstItem.variant;
  const action = (id: string, item: StackedItem) => (item.actionLabel === undefined ? null : <ButtonAction variant="secondary" size="sm" label={item.actionLabel} loading={item.busy === true} onClick={() => run(id)} />);
  return (
    <Banner
      variant={variant}
      action={
        <HorizontalStack gap="gap-2">
          {foldable ? (
            <ButtonAction variant="link" underline="always" size="xs" ariaExpanded={open} onClick={onToggle} label={open ? 'Show less' : more > 0 ? `Show all ${entries.length}` : 'Show more'} />
          ) : null}
          {open ? null : action(firstId, firstItem)}
        </HorizontalStack>
      }
    >
      {open ? (
        <VerticalStack as="ul" gap="gap-1.5">
          {entries.map(([id, item]) => (
            <HorizontalStack key={id} as="li" gap="gap-2" wrap={true} align="items-start" data-stacked-item={item.variant}>
              <Text text={prose(item.text)} />
              {action(id, item)}
              {item.line === undefined ? null : (
                <Text text={item.line} size="xs" block data-action-result="" />
              )}
              <BannerDetails lines={item.details} />
            </HorizontalStack>
          ))}
        </VerticalStack>
      ) : (
        <VerticalStack gap="gap-1.5" data-folded="true">
          <Text text={title} />
          {more > 0 ? <Text text={`and ${more} more`} weight="semibold" /> : null}
          {firstItem.line === undefined ? null : (
            <Text text={firstItem.line} size="xs" block data-action-result="" />
          )}
        </VerticalStack>
      )}
    </Banner>
  );
}
