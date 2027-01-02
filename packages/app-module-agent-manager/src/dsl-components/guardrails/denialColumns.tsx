import { Text, type TableColumn } from '@wadeck-app/dsl-ui';
import { folderName } from '../logic/forms/folderPicker.js';
import { clockText } from '../logic/guardrails.js';
import type { DenialDto } from '../shared.js';
import { DecisionCell } from './cells/DecisionCell.js';
import { DetailCell } from './cells/DetailCell.js';
import { SessionIdCell } from './cells/SessionIdCell.js';

/** One row of the denial timeline: the denial and a key that tells it from its neighbours (same second, same session). */
export type DenialTableRow = { key: string; denial: DenialDto };

export interface DenialColumnsOptions {
  /** The command texts were fetched (PIN route): a denial with a command shows it, one without says why it does not. */
  withCommands: boolean;
  /** The keys of the rows whose command is shown in full. */
  expanded: ReadonlySet<string>;
  onToggle: (key: string) => void;
}

/** The columns of the denial timeline. Short values stay on one line (`nowrap`), the last column is free text and breaks. */
export function denialColumns({ withCommands, expanded, onToggle }: DenialColumnsOptions): TableColumn<DenialTableRow>[] {
  return [
    { key: 'time', label: 'Time', nowrap: true, render: (row) => <Text text={clockText(row.denial.at)} tabular /> },
    { key: 'decision', label: 'Decision', nowrap: true, render: (row) => <DecisionCell denial={row.denial} /> },
    { key: 'category', label: 'Category', nowrap: true, render: (row) => <Text text={row.denial.category} weight="medium" /> },
    { key: 'session', label: 'Session', render: (row) => <SessionIdCell denial={row.denial} /> },
    { key: 'tool', label: 'Tool', nowrap: true, render: (row) => row.denial.tool },
    { key: 'project', label: 'Project', render: (row) => folderName(row.denial.project), cellTitle: (row) => row.denial.project },
    {
      key: 'detail',
      label: 'Command or file',
      render: (row) => <DetailCell denial={row.denial} withCommands={withCommands} full={expanded.has(row.key)} onToggle={() => onToggle(row.key)} />,
    },
  ];
}
