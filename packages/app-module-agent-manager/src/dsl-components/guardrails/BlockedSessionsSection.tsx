import { DataTable, HorizontalStack, Section, Text, VerticalStack, type TableColumn } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { CategoryList } from './CategoryList.js';
import { PAGE_ROWS, ShowMoreToggle } from './ShowMoreToggle.js';
import { folderName } from '../logic/folderPicker.js';
import { remainingText } from '../logic/guardrails.js';
import type { SessionBlocksDto } from '../shared.js';
import { Empty } from './Empty.js';
import { SessionCell } from './SessionCell.js';

type BlockedRow = { key: string; item: SessionBlocksDto; now: number };

/** The three-way sentence of the refused bypass requests: timed out, some refused, none. */
function RefusedCell({ item, now }: { item: SessionBlocksDto; now: number }) {
  if (item.timeoutUntil !== null) {
    return <Text text={`Timed out for ${remainingText(item.timeoutUntil - now)} after ${item.refusedCount} refused requests`} tone="warning" />;
  }
  if (item.refusedCount > 0) {
    return <Text text={`${item.refusedCount} refused (3 start a 30 min timeout)`} />;
  }
  return <Text text="none refused" tone="muted" />;
}

const COLUMNS: TableColumn<BlockedRow>[] = [
  { key: 'session', label: 'Session', render: (row) => <SessionCell sessionId={row.item.sessionId} name={row.item.sessionName} /> },
  { key: 'project', label: 'Project', render: (row) => folderName(row.item.project), cellTitle: (row) => row.item.project },
  { key: 'blocks', label: 'Blocked in total', render: (row) => (row.item.total === 0 ? <Text text="none" tone="muted" /> : <CategoryList blocks={row.item.blocks} />) },
  { key: 'refused', label: 'Bypass requests', render: (row) => <RefusedCell item={row.item} now={row.now} /> },
];

/** The counters of the plugin per session: blocked N times on [category], refused requests and a timeout. A "copy command" gives the text to run in that session. */
export function BlockedSessionsSection({ sessions, now }: { sessions: readonly SessionBlocksDto[]; now: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? sessions : sessions.slice(0, PAGE_ROWS);
  const rows: BlockedRow[] = shown.map((item) => ({ key: `${item.project}|${item.sessionId}`, item, now }));
  return (
    <Section id="guardrails-blocked" icon="shield-alert" title="Blocked sessions" count={sessions.length}>
      {sessions.length === 0 ? (
        <Empty title="No session has been blocked" hint="Counters come from the plugin state of each scanned project. They count only the denials that carry a bypass hint; the timeline below counts every denial." />
      ) : (
        <VerticalStack gap="gap-2">
          <DataTable rows={rows} columns={COLUMNS} rowKey="key" minWidth={40} />
          {sessions.length > PAGE_ROWS ? (
            <HorizontalStack>
              <ShowMoreToggle hidden={sessions.length - PAGE_ROWS} open={all} onToggle={() => setAll(!all)} noun="sessions" />
            </HorizontalStack>
          ) : null}
        </VerticalStack>
      )}
    </Section>
  );
}
