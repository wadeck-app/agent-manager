/**
 * @fork
 * @upstream Icon, VerticalStack
 * @lacks native divs with Tailwind for search field wrapper and scrollable picker panel
 * @considered Icon, VerticalStack
 */

import { type ReactNode } from 'react';
import { PICKER_PANEL } from '../commons/uiUtils.js';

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

export interface PickerPanelProps {
  children: ReactNode;
  className?: string;
}

/** Scrollable container for the folder picker list with fixed height. */
export function PickerPanelWrapper({ children, className }: PickerPanelProps) {
  return (
    <div className={className || PICKER_PANEL}>
      {children}
    </div>
  );
}
