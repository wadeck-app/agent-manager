/**
 * @fork
 * @upstream PageRootStack
 * @lacks the root column of a page that carries the module font family (the `font-am` utility): VerticalStack has no class or font prop, and a wrapper element around it would be one more box in the page layout
 * @considered VerticalStack, Card
 */

import type { ReactNode, RefObject } from 'react';

export interface PageFontRootProps {
  /** Takes the height the parent gives it, like `VerticalStack fill` (the workspace fills the content area). */
  fill?: boolean;
  /** The column of a scrolling page: `gap-3` between its blocks and `py-4` above and below (`VerticalStack gap="gap-3" paddingY="lg"`). */
  spaced?: boolean;
  /** Code only: the root element, to measure it (useFillContentArea). */
  elementRef?: RefObject<HTMLDivElement | null>;
  /** Data attributes (`data-testid`...) go to the root element. */
  [dataAttribute: `data-${string}`]: string | undefined;
  children: ReactNode;
}

/** The root element of a module page: a flex column in Geist (`font-am`). It IS the page root, not a wrapper around it; dsl-ui dialogs and popovers are portaled outside it and keep the theme font. */
export function PageFontRoot({ fill = false, spaced = false, elementRef, children, ...rest }: PageFontRootProps) {
  const data = Object.fromEntries(Object.entries(rest).filter(([name]) => name.startsWith('data-')));
  return (
    <div ref={elementRef} className={`font-am flex flex-col ${fill ? 'h-full min-h-0 flex-1' : ''} ${spaced ? 'gap-3 py-4' : ''}`} {...data}>
      {children}
    </div>
  );
}
