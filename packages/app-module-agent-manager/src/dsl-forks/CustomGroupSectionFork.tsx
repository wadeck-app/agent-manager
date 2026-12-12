/**
 * @fork
 * @upstream GroupTreeItem
 * @lacks a tree item with aria-level, aria-expanded, aria-selected attributes for tree semantics, plus drag-drop zone indicators using conditional classNames
 * @considered Collapsible, Accordion, VerticalStack
 */

import type { KeyboardEvent, ReactNode } from 'react';

export interface CustomGroupSectionForkProps {
  groupId: string;
  groupName: string;
  tabbable: boolean;
  into: boolean;
  open: boolean;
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
          {...dndHeaderProps}
        >
          {headerContent}
        </div>
        {open ? (
          <div role="group" aria-label={groupName}>
            {hasEmptyState ? (
              <div {...dndEmptyProps}>{bodyContent}</div>
            ) : (
              bodyContent
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
