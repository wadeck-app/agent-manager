/**
 * @fork
 * @upstream SelectAllSlot
 * @lacks 'a container that reserves space at both compact (icon-only) and normal widths so the layout never shifts when selection mode toggles'
 * @considered HorizontalStack
 */
import React from 'react';

interface SelectAllSlotForkProps {
  children: React.ReactNode;
  compact?: boolean;
}

export function SelectAllSlotFork({ children, compact = false }: SelectAllSlotForkProps) {
  const className = compact ? 'inline-flex min-w-[1.375rem]' : 'inline-flex min-w-[calc(var(--text-xs,0.75rem)*9.5)]';
  return (
    <span data-select-all-slot="" className={className}>
      {children}
    </span>
  );
}
