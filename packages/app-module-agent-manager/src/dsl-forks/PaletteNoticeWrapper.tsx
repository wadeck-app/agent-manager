import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream PaletteNoticeContainer
 * @lacks a styled wrapper for notice banners in the palette panel (small padding)
 * @considered VerticalStack, nothing
 */

interface PaletteNoticeWrapperProps {
  children: ReactNode;
}

export function PaletteNoticeWrapper({ children }: PaletteNoticeWrapperProps) {
  return <div className="p-1">{children}</div>;
}
