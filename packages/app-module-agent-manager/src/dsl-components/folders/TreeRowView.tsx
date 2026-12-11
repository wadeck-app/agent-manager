import { Tooltip } from '@wadeck-app/dsl-ui';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { samePath } from '../logic/folderPicker.js';
import { TIP_FILL } from '../ui/tipWrap.js';
import { BranchBadge } from './BranchBadge.js';
import { EmptyLine } from './EmptyLine.js';
import { FailedLine } from './FailedLine.js';
import { FolderGlyph } from './FolderGlyph.js';
import { LoadingLine } from './LoadingLine.js';
import { TruncatedLine } from './TruncatedLine.js';
import { PICKER_ROW, PICKER_ROW_SELECTED } from './folderParts.js';
import type { FolderRow, TreeRow } from './treeModel.js';

interface TreeRowViewProps {
  row: TreeRow;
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
  const indent = { paddingLeft: `calc(${row.depth} * 1rem + 0.5rem)` };
  if (row.kind === 'folder') {
    const selected = samePath(value, row.path);
    const Chevron = row.expanded ? ChevronDown : ChevronRight;
    return (
      <li role="none">
        <Tooltip className={TIP_FILL} content={row.path}>
          <div
            data-tip-fill=""
            role="treeitem"
            aria-level={row.depth + 1}
            aria-expanded={row.expanded}
            aria-selected={selected}
            tabIndex={row.path === current ? 0 : -1}
            data-folder-path={row.path}
            onClick={() => (disabled ? undefined : onChoose(row))}
            onFocus={() => onActivate(row.path)}
            style={indent}
            className={`${PICKER_ROW} cursor-pointer ${selected ? PICKER_ROW_SELECTED : ''}`}
          >
            <Chevron aria-hidden="true" className="h-am-icon-sm w-am-icon-sm shrink-0 text-muted" />
            <FolderGlyph entry={row.entry} />
            <span className="min-w-0 truncate">{row.entry.name}</span>
            <BranchBadge branch={row.entry.branch} />
          </div>
        </Tooltip>
      </li>
    );
  }
  if (row.kind === 'failed') {
    return (
      <li role="none" style={indent}>
        <FailedLine text={row.text} onRetry={() => onRetry(row.path)} />
      </li>
    );
  }
  return (
    <li role="none" style={indent}>
      {row.kind === 'loading' ? <LoadingLine what="Reading the folder..." /> : null}
      {row.kind === 'empty' ? <EmptyLine>{row.filtered === true ? 'No folder matches the filter.' : 'No subfolder.'}</EmptyLine> : null}
      {row.kind === 'truncated' ? <TruncatedLine limit={row.limit ?? 0} /> : null}
    </li>
  );
}
