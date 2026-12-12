import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream ListboxContainer
 * @lacks a listbox container that accepts ariaLabel and onKeyDown and renders with flex layout; VerticalStack has no role 'listbox' in its StackRole union
 * @considered VerticalStack
 */

interface ColumnsPickerListProps {
  ariaLabel: string;
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void;
  children: ReactNode;
}

export function ColumnsPickerList({
  ariaLabel,
  onKeyDown,
  children,
}: ColumnsPickerListProps) {
  return (
    <div
      role="listbox"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className="flex flex-col gap-0"
    >
      {children}
    </div>
  );
}
