import { Section, Text } from '@wadeck-app/dsl-ui';
import type { GrantDto } from '#dsl-components/detail/deps.js';
import { fromFile } from './grantModel.js';
import { GrantRows } from './GrantRows.js';

/** Bypasses read from the plugin files (the other sessions, or this one without the admin CLI): read-only, nothing here can revoke them. */
export function GrantList({ title, grants, empty, now, showSession }: { title: string; grants: readonly GrantDto[]; empty: string; now: number; showSession: boolean }) {
  return (
    <Section title={title} level={3} icon="key-round" count={grants.length}>
      {grants.length === 0 ? <Text text={empty} tone="muted" size="xs" /> : <GrantRows grants={grants.map((grant) => fromFile(grant, showSession))} now={now} busy={false} />}
    </Section>
  );
}
