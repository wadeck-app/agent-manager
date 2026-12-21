import type { ReactNode } from 'react';
import { LIST_LEFT_INSET } from '../commons/herdrRowClasses.js';

/**
 * @fork
 * @upstream DropZone
 * @lacks a drop zone with conditional ring styling for drag-and-drop feedback, section header with border and muted text styling
 * @considered VerticalStack
 */

interface UngroupedSectionProps {
  grouping: 'workspace' | 'none';
  searching: boolean;
  isEmpty: boolean;
  isOver: boolean;
  dndProps: Record<string, unknown>;
  children: ReactNode;
}

export function UngroupedSection({
  grouping,
  searching,
  isEmpty,
  isOver,
  dndProps,
  children,
}: UngroupedSectionProps) {
  const className = `min-h-am-hit ${isOver ? 'ring-2 ring-inset ring-primary' : ''}`;
  const headerText = grouping === 'none' ? 'Ungrouped' : 'Ungrouped, by workspace';
  const emptyText = searching ? 'No ungrouped agent matches.' : 'Every agent is in a group. Drop one here to take it out of its group.';

  return (
    <div
      role="group"
      aria-label="Ungrouped"
      data-ungrouped=""
      {...dndProps}
      className={className}
    >
      <div className="border-t border-border">
        <p className={`${LIST_LEFT_INSET} pb-1 pr-3 pt-3 text-xs font-medium text-muted`}>{headerText}</p>
      </div>
      {isEmpty ? (
        <p className={`${LIST_LEFT_INSET} py-2 pr-3 text-xs text-muted`}>{emptyText}</p>
      ) : (
        children
      )}
    </div>
  );
}
