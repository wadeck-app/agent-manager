/**
 * @fork
 * @upstream PickerOptionPathWrapper
 * @lacks a styled wrapper for the truncated path text inside a palette option row (truncates, muted, small)
 * @considered nothing (simple layout wrapper)
 */

interface PaletteOptionPathProps {
  path: string;
}

export function PaletteOptionPath({ path }: PaletteOptionPathProps) {
  return <span className="min-w-0 truncate text-xs text-muted">{path}</span>;
}
