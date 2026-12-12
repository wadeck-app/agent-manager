import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream DropZone
 * @lacks a drop zone with conditional ring styling for drag-and-drop feedback, section header with border and muted text styling
 * @considered Selectable (overlay-based, not layout)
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
      <p className="border-t border-border px-3 pb-1 pt-3 text-xs font-medium text-muted">{headerText}</p>
      {isEmpty ? (
        <p className="px-3 py-2 text-xs text-muted">{emptyText}</p>
      ) : (
        children
      )}
    </div>
  );
}
