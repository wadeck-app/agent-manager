/**
 * @fork
 * @upstream FlexMinHeightLayout
 * @lacks a flex column layout with minimum height constraint using native div and Tailwind classes
 * @considered VerticalStack but does not support min-h-[7rem] or preserve content sizing
 */

interface DetailLogAreaForkProps {
  children: React.ReactNode;
}

export function DetailLogAreaFork({ children }: DetailLogAreaForkProps) {
  return (
    <div data-detail-log="" className="flex min-h-[7rem] flex-1 flex-col">
      {children}
    </div>
  );
}
