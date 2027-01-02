import { HorizontalStack, ListRow, Text } from '@wadeck-app/dsl-ui';
import type { RemoteRowDto } from '#commons/remote.js';
import { StateChip } from '../ui/marks/StateChip.js';

/**
 * One remote agent: its state, `<machine>/<agent>`, its folder (marked "last answer" when the machine did not answer the last check). The selected one gets the
 * selected look of the design system (a left accent border and a tinted fill, `aria-pressed`), so it is no fixed colour. Goes in a ListRowGroup.
 */
export function RemoteRow({ row, selected, onSelect }: { row: RemoteRowDto; selected: boolean; onSelect: () => void }) {
  return (
    <ListRow selected={selected} ariaLabel={row.name} onClick={onSelect} data={{ 'remote-row': row.key, 'remote-stale': row.stale }}>
      <HorizontalStack gap="gap-2" align="items-center" wrap>
        <StateChip state={row.state} />
        <Text text={row.name} weight="semibold" />
        <Text text={row.stale ? `${row.folder} (last answer)` : row.folder} tone="muted" size="xs" truncate />
        {row.alive && !row.livenessProved ? <Text text="not proved running" tone="warning" size="xs" /> : null}
      </HorizontalStack>
    </ListRow>
  );
}
