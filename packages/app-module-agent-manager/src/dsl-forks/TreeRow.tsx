import type { ReactNode } from 'react';
import { Tooltip } from '@wadeck-app/dsl-ui';

/**
 * @fork
 * @upstream TreeRow
 * @lacks a styled tree item with depth-based indent, expanded state, keyboard focus ring and selection highlight, and a list-item wrapper with tooltip
 * @considered Selectable, TreeView (both use divs with text overlay, not flex + content alignment like a list row)
 */

const PICKER_ROW = `flex min-h-am-row w-full items-center gap-1.5 px-2 py-0.5 text-left text-sm text-content hover:bg-muted-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500`;
const PICKER_ROW_SELECTED = 'bg-primary-light';
const TIP_FILL = 'w-full';

interface TreeRowProps {
  depth: number;
  selected: boolean;
  expanded: boolean;
  onClick: () => void;
  onFocus: () => void;
  tabIndex: number;
  dataFolderPath: string;
  tooltipContent?: string;
  children: ReactNode;
}

export function TreeRow({
  depth,
  selected,
  expanded,
  onClick,
  onFocus,
  tabIndex,
  dataFolderPath,
  tooltipContent,
  children,
}: TreeRowProps) {
  const indent = { paddingLeft: `calc(${depth} * 1rem + 0.5rem)` };

  const content = (
    <div
      role="treeitem"
      aria-level={depth + 1}
      aria-expanded={expanded}
      aria-selected={selected}
      tabIndex={tabIndex}
      data-folder-path={dataFolderPath}
      onClick={onClick}
      onFocus={onFocus}
      style={indent}
      className={`${PICKER_ROW} cursor-pointer ${selected ? PICKER_ROW_SELECTED : ''}`}
    >
      {children}
    </div>
  );

  return (
    <li role="none">
      {tooltipContent ? <Tooltip className={TIP_FILL} content={tooltipContent}>{content}</Tooltip> : content}
    </li>
  );
}
