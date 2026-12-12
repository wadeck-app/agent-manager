/**
 * @fork
 * @upstream ResponsiveGrid
 * @lacks a responsive two-column grid for mobile-first layouts with custom column counts per breakpoint
 * @considered HorizontalStack, VerticalStack
 */

interface ResponsiveGridProps {
  columns?: number;
  gap?: string;
  breakpoint?: 'sm' | '2xl';
  children: React.ReactNode;
}

export function ResponsiveGrid({ columns = 2, gap = 'gap-3', breakpoint = 'sm', children }: ResponsiveGridProps) {
  const gridColsClass = columns === 2 ? `${breakpoint}:grid-cols-2` : columns === 1 ? '' : `${breakpoint}:grid-cols-${columns}`;
  return (
    <div className={`grid items-start ${gap} ${gridColsClass}`}>
      {children}
    </div>
  );
}
