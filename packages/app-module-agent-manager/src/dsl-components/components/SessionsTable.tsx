import { Badge, DataTable, Text, Tooltip, type TableColumn } from '@wadeck-app/dsl-ui';
import { PAGE_BASE } from '../data/http.js';
import { clockText } from '../logic/guardrails.js';
import type { SessionRowDto } from '../shared.js';
import { STATE_MEANING } from '../logic/states.js';
import { StateChip } from '../ui/StateChip.js';
import { SessionLinkCell } from '../../dsl-forks/SessionLinkCell.js';

export interface SessionsTableProps {
  /** `$sources.sessions.sessions`: the rows of the page source (the page owns the poll). Absent while the first answer is awaited. */
  rows?: SessionRowDto[];
  /** `$sources.sessions.hiddenText`: the sentence that says how many dead sessions the filter hides. Empty or absent: none. */
  hiddenText?: string;
  /** `$sources.sessions.emptyText`: why there is nothing to list (no registry folder, only dead sessions...). Empty or absent: the plain "No session to show". */
  emptyText?: string;
}

/** What the registry says, with what it waits for when it says so: "busy", "waiting: permission prompt". */
function detailOf(row: SessionRowDto): string {
  return row.reason === '' ? row.status : `${row.status}: ${row.reason}`;
}

type SessionTableRow = { key: string; row: SessionRowDto };

const COLUMNS: TableColumn<SessionTableRow>[] = [
  {
    key: 'session',
    label: 'Session',
    nowrap: true,
    render: (data) => (
      <Tooltip content={`${data.row.displayName} (${data.row.sessionId})`} describe={false}>
        <SessionLinkCell displayName={data.row.displayName} sessionId={data.row.sessionId} pageBase={PAGE_BASE} />
      </Tooltip>
    ),
  },
  {
    key: 'folder',
    label: 'Folder',
    nowrap: true,
    render: (data) => (
      <Tooltip content={data.row.cwd} describe={false}>
        <Text text={data.row.folder} />
      </Tooltip>
    ),
  },
  {
    key: 'status',
    label: 'Status',
    nowrap: true,
    render: (data) => (
      <Tooltip content={STATE_MEANING[data.row.state]}>
        <StateChip state={data.row.state} />
      </Tooltip>
    ),
  },
  {
    key: 'detail',
    label: 'Detail',
    wrap: 'anywhere',
    render: (data) => (
      <Tooltip content={detailOf(data.row)} describe={false}>
        <Text text={detailOf(data.row)} />
      </Tooltip>
    ),
  },
  {
    key: 'statusTime',
    label: 'Status since',
    nowrap: true,
    cellTitle: (data) => (data.row.statusUpdatedAt === undefined ? '' : clockText(data.row.statusUpdatedAt)),
    render: (data) =>
      data.row.statusUpdatedAt === undefined ? null : (
        <Tooltip content={clockText(data.row.statusUpdatedAt)} describe={false}>
          <Text text={clockText(data.row.statusUpdatedAt).slice(5, 16)} />
        </Tooltip>
      ),
  },
  {
    key: 'pid',
    label: 'PID',
    nowrap: true,
    render: (data) => <Text text={String(data.row.pid)} mono />,
  },
  {
    key: 'harness',
    label: 'Harness',
    nowrap: true,
    render: (data) => <Badge label={data.row.harness} tone="subtle" />,
  },
  {
    key: 'alive',
    label: 'Alive',
    nowrap: true,
    render: (data) => <Badge label={data.row.alive ? 'alive' : 'dead'} variant={data.row.alive ? 'success' : 'danger'} tone="subtle" />,
  },
];

/**
 * The Table page: one row per session, every registry field in a column. A data table with a minimum width, a visible cue
 * when columns are out of view. A long name is cut with an ellipsis (its full text is the tooltip), never in the middle of a word on two lines. The state is the chip of the Agents page (same words, same colours); the harness is a
 * neutral chip (its version is information, not a verdict: a colour would make 2.1.322 look wrong).
 *
 * @registryCategory composite
 * @registryTags sessions table
 */
export function SessionsTable({ rows, hiddenText, emptyText }: SessionsTableProps) {
  const tableRows = rows?.map((row) => ({ key: row.sessionId, row })) ?? [];
  return (
    <>
      {hiddenText === undefined || hiddenText === '' ? null : <Text text={hiddenText} size="sm" tone="muted" block />}
      <DataTable
        rows={tableRows}
        columns={COLUMNS}
        rowKey="key"
        loading={rows === undefined}
        emptyMessage={emptyText === undefined || emptyText === '' ? 'No session to show' : emptyText}
      />
    </>
  );
}
