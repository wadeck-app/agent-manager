/**
 * @fork
 * @upstream ResponsiveGrid
 * @lacks a responsive two-column grid for mobile-first layouts with custom column counts per breakpoint
 * @considered Stack, Box, Grid
 */

interface ResponsiveGridProps {
  columns?: number;
  gap?: string;
  children: React.ReactNode;
}

export function ResponsiveGrid({ columns = 2, gap = 'gap-3', children }: ResponsiveGridProps) {
  const gridColsClass = columns === 2 ? 'sm:grid-cols-2' : columns === 1 ? '' : `sm:grid-cols-${columns}`;
  return (
    <div className={`grid items-start ${gap} ${gridColsClass}`}>
      {children}
    </div>
  );
}
