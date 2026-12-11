import { Badge, ButtonAction, HorizontalStack, Text, Tooltip, VerticalStack, type TableColumn } from '@wadeck-app/dsl-ui';
import { folderName } from '../logic/folderPicker.js';
import { clockText, previewOf, subagentOf } from '../logic/guardrails.js';
import type { DenialDto } from '../shared.js';

/** One row of the denial timeline: the denial and a key that tells it from its neighbours (same second, same session). */
export type DenialTableRow = { key: string; denial: DenialDto };

export interface DenialColumnsOptions {
  /** The command texts were fetched (PIN route): a denial with a command shows it, one without says why it does not. */
  withCommands: boolean;
  /** The keys of the rows whose command is shown in full. */
  expanded: ReadonlySet<string>;
  onToggle: (key: string) => void;
}

function DecisionCell({ denial }: { denial: DenialDto }) {
  return denial.decision === 'deny' ? (
    <Badge label="Denied" variant="danger" tone="subtle" size="sm" icon="circle-off" />
  ) : (
    <Badge label="Asked" variant="warning" tone="subtle" size="sm" icon="circle-help" title="Asked the user" />
  );
}

function SessionIdCell({ denial }: { denial: DenialDto }) {
  const sub = subagentOf(denial.session);
  return (
    <VerticalStack gap="gap-0" align="items-start">
      <Tooltip content={denial.session}>
        <Text text={denial.prefix} mono />
      </Tooltip>
      {denial.sessionName !== '' ? <Text text={denial.sessionName} size="xs" tone="muted" /> : null}
      {sub !== '' ? <Text text={`sub-agent ${sub}`} size="xs" tone="muted" /> : null}
    </VerticalStack>
  );
}

/** The file the tool touched, or the command (when the PIN route gave it, cut with "Show full"), or the reason there is none. */
function DetailCell({ denial, withCommands, full, onToggle }: { denial: DenialDto; withCommands: boolean; full: boolean; onToggle: () => void }) {
  const detail = denial.command !== undefined ? previewOf(denial.command, full) : undefined;
  if (detail === undefined) {
    if (denial.file !== '') {
      return <Text text={denial.file} mono wrap="anywhere" />;
    }
    return <Text text={denial.hasCommand && !withCommands ? 'Command hidden: turn on Show commands (PIN)' : 'no command'} tone="muted" />;
  }
  return (
    <VerticalStack gap="gap-1" align="items-start">
      {denial.file !== '' ? <Text text={denial.file} mono wrap="anywhere" /> : null}
      <HorizontalStack wrap gap="gap-2" align="items-start">
        <Text text={detail.text} mono wrap="anywhere" />
        {detail.cut || full ? <ButtonAction variant="link" size="xs" onClick={onToggle} label={full ? 'Show less' : 'Show full'} /> : null}
      </HorizontalStack>
    </VerticalStack>
  );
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
