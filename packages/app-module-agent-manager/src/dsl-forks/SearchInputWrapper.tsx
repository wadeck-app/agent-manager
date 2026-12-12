/**
 * @fork
 * @upstream none
 * @lacks native divs with Tailwind for search field wrapper and scrollable picker panel
 * @considered Icon, VerticalStack
 */

import { type ReactNode } from 'react';


export interface SearchInputWrapperProps {
  children: ReactNode;
  className?: string;
}

/** Wrapper div with relative positioning for the search field icon overlay. */
export function SearchInputWrapper({ children, className }: SearchInputWrapperProps) {
  return (
    <div className={className || 'relative'}>
      {children}
    </div>
  );
}
