import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream PickerOptionGroup
 * @lacks a styled group container for palette options with no gap between rows
 * @considered nothing (simple layout wrapper)
 */

interface PaletteKindGroupProps {
  ariaLabel: string;
  children: ReactNode;
}

export function PaletteKindGroup({ ariaLabel, children }: PaletteKindGroupProps) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-col">
      {children}
    </div>
  );
}
