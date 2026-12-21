/**
 * @fork
 * @upstream GroupTreeItem
 * @lacks a tree item with aria-level, aria-expanded, aria-selected attributes for tree semantics, plus drag-drop zone indicators using conditional classNames
 * @considered Collapsible, VerticalStack
 */

import type { KeyboardEvent, ReactNode } from 'react';
import { LIST_LEFT_INSET } from '../commons/herdrRowClasses.js';

export interface CustomGroupSectionForkProps {
  groupId: string;
  groupName: string;
  tabbable: boolean;
  into: boolean;
  open: boolean;
  /** The box of the header (its left inset is the one of the rows, so the select-all box shares their column). */
  headerClassName: string;
  headerContent: ReactNode;
  bodyContent: ReactNode;
  hasEmptyState: boolean;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onHeaderClick: () => void;
  dndSectionProps: Record<string, any>;
  dndHeaderProps: Record<string, any>;
  dndEmptyProps: Record<string, any>;
}

export function CustomGroupSectionFork({
  groupId,
  groupName,
  tabbable,
  into,
  open,
  headerClassName,
  headerContent,
  bodyContent,
  hasEmptyState,
  onKeyDown,
  onHeaderClick,
  dndSectionProps,
  dndHeaderProps,
  dndEmptyProps,
}: CustomGroupSectionForkProps) {
  return (
    <div role="none" data-custom-group={groupId} {...dndSectionProps} className={into ? 'ring-2 ring-inset ring-primary' : ''}>
      <div>
        <div
          role="treeitem"
          aria-level={1}
          aria-expanded={open}
          aria-selected={false}
          data-nav-item=""
          data-group-id={groupId}
          tabIndex={tabbable ? 0 : -1}
          onClick={onHeaderClick}
          onKeyDown={onKeyDown}
          className={headerClassName}
          {...dndHeaderProps}
        >
          {headerContent}
        </div>
        {open ? (
          <div role="group" aria-label={groupName}>
            {hasEmptyState ? (
              <div {...dndEmptyProps} className={`${LIST_LEFT_INSET} py-1 pr-3`}>{bodyContent}</div>
            ) : (
              bodyContent
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
