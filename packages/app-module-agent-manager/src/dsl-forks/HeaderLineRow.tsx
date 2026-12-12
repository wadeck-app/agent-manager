/**
 * @fork
 * @upstream HorizontalStack
 * @lacks 'a measured one-line row that takes the free width of its wrapping parent (flex-1, min 15rem), clips instead of wrapping, and lets its children shrink only when asked'
 * @considered HorizontalStack, ScrollArea
 */
import type { ReactNode, Ref } from 'react';

export interface HeaderLineRowProps {
  /** The row is measured by the caller (the chips that fit stay): its element is handed back here. */
  innerRef: Ref<HTMLDivElement>;
  /** True when even the bare line does not fit: the children may then shrink; otherwise none of them does. */
  tight: boolean;
  children: ReactNode;
}

/** The one line of the header: name, state, age and the chips that fit, clipped at the right edge of the free width. */
export function HeaderLineRow({ innerRef, tight, children }: HeaderLineRowProps) {
  return (
    <div ref={innerRef} data-header-line="" className={`flex min-w-[15rem] flex-1 flex-nowrap items-center gap-x-2 overflow-x-clip whitespace-nowrap ${tight ? '' : '[&>*]:shrink-0'}`}>
      {children}
    </div>
  );
}
