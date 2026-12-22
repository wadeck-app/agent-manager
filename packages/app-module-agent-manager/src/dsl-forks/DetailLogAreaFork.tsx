/**
 * @fork
 * @upstream FlexMinHeightLayout
 * @lacks a flex column layout with minimum height constraint using native div and Tailwind classes; VerticalStack does not support min-h-[7rem] or preserve content sizing
 * @considered VerticalStack
 */

import { setBatchSlot } from '@/commons/batchSlot.js';

interface DetailLogAreaForkProps {
  children: React.ReactNode;
}

export function DetailLogAreaFork({ children }: DetailLogAreaForkProps) {
  return (
    <div data-detail-log="" className="relative flex min-h-[7rem] flex-1 flex-col">
      {children}
      <div ref={setBatchSlot} data-batch-slot="" className="pointer-events-none absolute inset-x-0 bottom-2 z-10 flex justify-center" />
    </div>
  );
}
