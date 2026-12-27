import { HorizontalStack, Text, Tooltip } from '@wadeck-app/dsl-ui';
import { detailRows, leftOf } from './grantModel.js';
import { GrantShell } from './GrantShell.js';
import { useGrantRevoke, type GrantRowProps } from './GrantRowParts.js';

// The category takes the free room; the time left and the trash icon keep a fixed track, so that the times line up from one row to the next.
const COLUMNS = [
  { min: 0, max: 1, unit: 'fr' },
  { min: 6.5, max: 6.5 },
  { min: 1.75, max: 1.75 },
] as const;

/** The one look of a bypass: a table line: category, time left, trash in fixed columns (so that the times line up); the reason, the uses and the session are in the tooltip of the line. */
export function TableRow(props: GrantRowProps) {
  const { grant } = props;
  const { icon, confirmBox } = useGrantRevoke(props);
  const left = leftOf(grant, props.now);
  const hasExtra = grant.usesText !== '' || grant.sessionLabel !== '';
  return (
    <GrantShell grant={grant} confirmBox={confirmBox}>
      <HorizontalStack columns={COLUMNS} gapX="gap-2" align="items-center">
        <Tooltip rows={detailRows(grant)} maxWidth="sm" shrinkable>
          <Text text={grant.category} size="xs" weight="medium" tone={left.expired ? 'muted' : 'default'} wrap="anywhere" focusable data={{ 'grant-reason': true }} />
        </Tooltip>
        <HorizontalStack justify="justify-end">
          <Text text={left.text} size="xs" tone={left.soon ? 'warning' : 'muted'} tabular wrap="never" data={{ 'grant-left': true }} />
        </HorizontalStack>
        <HorizontalStack justify="justify-end">{icon}</HorizontalStack>
      </HorizontalStack>
      {hasExtra ? (
        <Text text="" size="xs" tone="muted" truncate>
          {grant.usesText === '' ? null : <Text text={grant.usesText} tone="muted" data={{ 'grant-uses': true }} />}
          {grant.usesText !== '' && grant.sessionLabel !== '' ? <Text text=", " tone="muted" /> : null}
          {grant.sessionLabel === '' ? null : <Text text={grant.sessionLabel} tone="muted" data={{ 'grant-session': true }} />}
        </Text>
      ) : null}
    </GrantShell>
  );
}
