import { DataTable, Section, Text, VerticalStack, type TableColumn } from '@wadeck-app/dsl-ui';
import { folderName } from '#dsl-components/logic/forms/folderPicker.js';
import { clockText, remainingText } from '#dsl-components/logic/guardrails.js';
import type { GrantDto } from '#dsl-components/shared.js';
import { Empty } from '../Empty.js';
import { SessionCell } from '../cells/SessionCell.js';

type GrantRow = { key: string; grant: GrantDto; left: number };

/** The sentence about the entries the hook ignores: "N entries are left out" in the empty state, "N more entries" under the table. */
function hiddenEntriesText(count: number, more: boolean): string {
  return `${count}${more ? ' more' : ''} entr${count === 1 ? 'y is' : 'ies are'} left out because the hook ignores them (expired, used up, or expiring more than 24 h ahead).`;
}

// Short values stay on one line (`nowrap`); the reason is free text and breaks between words.
const COLUMNS: TableColumn<GrantRow>[] = [
  { key: 'category', label: 'Category', nowrap: true, render: (row) => <Text text={row.grant.category} weight="medium" /> },
  { key: 'mode', label: 'Mode', nowrap: true, render: (row) => (row.grant.mode === 'once' ? 'Once' : 'Time-boxed') },
  { key: 'left', label: 'Time left', nowrap: true, render: (row) => <Text text={remainingText(row.left)} tabular />, cellTitle: (row) => `Expires at ${clockText(row.grant.expiresAt)}` },
  { key: 'session', label: 'Session', render: (row) => <SessionCell sessionId={row.grant.sessionId} name={row.grant.sessionName} /> },
  { key: 'project', label: 'Project', nowrap: true, render: (row) => folderName(row.grant.project), cellTitle: (row) => row.grant.project },
  { key: 'rationale', label: 'Reason given', wrap: 'words', render: (row) => (row.grant.rationale === '' ? <Text text="none given" tone="muted" /> : row.grant.rationale) },
  { key: 'uses', label: 'Uses', nowrap: true, render: (row) => <Text text={row.grant.maxUses === null ? `${row.grant.used}` : `${row.grant.used} of ${row.grant.maxUses}`} tabular /> },
];

/** The bypasses the hook honours now: category, mode, time left, session, project, the reason the agent gave, uses. */
export function GrantsSection({ grants, hiddenEntries, now, scanned }: { grants: readonly GrantDto[]; hiddenEntries: number; now: number; scanned: number }) {
  const rows: GrantRow[] = grants.map((grant) => ({ key: `${grant.project}|${grant.id}`, grant, left: Math.max(0, grant.expiresAt - now) }));
  return (
    <Section id="guardrails-grants" icon="key-round" title="Active bypasses" count={grants.length}>
      {grants.length === 0 ? (
        <Empty title="No active bypass" hint={`${scanned} project folder(s) scanned.${hiddenEntries > 0 ? ` ${hiddenEntriesText(hiddenEntries, false)}` : ''}`} />
      ) : (
        <VerticalStack gap="gap-2">
          <DataTable rows={rows} columns={COLUMNS} rowKey="key" minWidth={50} />
          {hiddenEntries > 0 ? <Text text={hiddenEntriesText(hiddenEntries, true)} size="xs" tone="muted" /> : null}
        </VerticalStack>
      )}
    </Section>
  );
}
