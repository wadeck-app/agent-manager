/**
 * @fork
 * @upstream none
 * @lacks HorizontalStack cannot place a row on its own full-width line after its siblings, nor clip its overflow
 * @considered HorizontalStack
 */
import type { ReactNode } from 'react';

const SECOND_ROW_CLASS = 'order-last flex basis-full flex-nowrap items-center gap-x-2 overflow-x-clip whitespace-nowrap';

/** The second row of chips: as wide as the header, after the actions in the wrapping row of the header. */
export function HeaderSecondRow({ children }: { children: ReactNode }) {
  return (
    <div data-header-second-line="" className={SECOND_ROW_CLASS}>
      {children}
    </div>
  );
}
