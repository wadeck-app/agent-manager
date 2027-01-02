import { Icon } from '@wadeck-app/dsl-ui';
import { samePath } from '#dsl-components/logic/forms/folderPicker.js';
import { BranchBadge } from '../lines/BranchBadge.js';
import { EmptyLine } from '../lines/EmptyLine.js';
import { FailedLine } from '../lines/FailedLine.js';
import { FolderGlyph } from '../lines/FolderGlyph.js';
import { LoadingLine } from '../lines/LoadingLine.js';
import { TruncatedLine } from '../lines/TruncatedLine.js';
import { TreeRow } from '#dsl-forks/TreeRow.js';
import { TreeRowStatusLine } from '#dsl-forks/TreeRowStatusLine.js';
import { TruncatedName } from '#dsl-forks/TruncatedName.js';
import type { FolderRow, TreeRow as TreeRowModel } from './treeModel.js';

interface TreeRowViewProps {
  row: TreeRowModel;
  /** The text of the Folder field: the row of that folder is highlighted. */
  value: string;
  disabled: boolean;
  /** The folder row that takes the tab stop. */
  current: string | undefined;
  onChoose: (row: FolderRow) => void;
  onActivate: (path: string) => void;
  onRetry: (path: string) => void;
}

/** One line of the tree: a folder, or the loading, failed, empty or truncated note under an open folder. */
export function TreeRowView({ row, value, disabled, current, onChoose, onActivate, onRetry }: TreeRowViewProps) {
  if (row.kind === 'folder') {
    const selected = samePath(value, row.path);
    const chevronName = row.expanded ? 'chevron-down' : 'chevron-right';
    return (
      <TreeRow
        depth={row.depth}
        selected={selected}
        expanded={row.expanded}
        onClick={() => (disabled ? undefined : onChoose(row))}
        onFocus={() => onActivate(row.path)}
        tabIndex={row.path === current ? 0 : -1}
        dataFolderPath={row.path}
        tooltipContent={row.path}
      >
        <Icon name={chevronName} size="sm" tone="muted" invisible />
        <FolderGlyph entry={row.entry} />
        <TruncatedName>{row.entry.name}</TruncatedName>
        <BranchBadge branch={row.entry.branch} />
      </TreeRow>
    );
  }
  if (row.kind === 'failed') {
    return (
      <TreeRowStatusLine depth={row.depth}>
        <FailedLine text={row.text} onRetry={() => onRetry(row.path)} />
      </TreeRowStatusLine>
    );
  }
  return (
    <TreeRowStatusLine depth={row.depth}>
      {row.kind === 'loading' ? <LoadingLine what="Reading the folder..." /> : null}
      {row.kind === 'empty' ? <EmptyLine>{row.filtered === true ? 'No folder matches the filter.' : 'No subfolder.'}</EmptyLine> : null}
      {row.kind === 'truncated' ? <TruncatedLine limit={row.limit ?? 0} /> : null}
    </TreeRowStatusLine>
  );
}
