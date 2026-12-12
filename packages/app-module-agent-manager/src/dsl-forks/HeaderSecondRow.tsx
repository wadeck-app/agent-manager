/**
 * @fork
 * @upstream HorizontalStack
 * @lacks 'a row that takes the whole width of a wrapping parent on its own line, after the other children of that parent (order-last, basis-full)'
 * @considered HorizontalStack, VerticalStack
 */
import type { ReactNode } from 'react';

/** The second row of chips: as wide as the header, after the actions in the wrapping row of the header. */
export function HeaderSecondRow({ children }: { children: ReactNode }) {
  return (
    <div data-header-second-line="" className="order-last flex basis-full flex-nowrap items-center gap-x-2 overflow-x-clip whitespace-nowrap">
      {children}
    </div>
  );
}
