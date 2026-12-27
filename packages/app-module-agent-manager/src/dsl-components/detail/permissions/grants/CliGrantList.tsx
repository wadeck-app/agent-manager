import { Section, Text } from '@wadeck-app/dsl-ui';
import { useNow, type CliGrantDto } from '#dsl-components/detail/deps.js';
import { fromCli } from './grantModel.js';
import { GrantRows } from './GrantRows.js';

/** The bypasses of this session from the admin CLI, with a one-second clock for the countdown (the list itself is read every 30 s). */
export function CliGrantList({ grants, cwdNote, busy, onRevoke }: { grants: readonly CliGrantDto[]; cwdNote: string; busy: boolean; onRevoke: (grant: CliGrantDto) => Promise<boolean> }) {
  const now = useNow(1000);
  return (
    <Section title="This session" level={3} icon="key-round" count={grants.length}>
      {cwdNote === '' ? null : <Text text={cwdNote} tone="muted" size="xs" wrap="words" />}
      {grants.length === 0 ? <Text text="No active bypass for this session." tone="muted" size="xs" /> : <GrantRows grants={grants.map(fromCli)} now={now} busy={busy} onRevoke={onRevoke} />}
    </Section>
  );
}
