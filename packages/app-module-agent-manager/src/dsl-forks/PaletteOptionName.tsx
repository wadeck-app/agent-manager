import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream PickerOptionNameWrapper
 * @lacks a styled wrapper for the name inside a palette option row (non-wrapping, medium weight)
 * @considered Text
 */

interface PaletteOptionNameProps {
  children: ReactNode;
}

export function PaletteOptionName({ children }: PaletteOptionNameProps) {
  return <span className="shrink-0 font-medium">{children}</span>;
}
