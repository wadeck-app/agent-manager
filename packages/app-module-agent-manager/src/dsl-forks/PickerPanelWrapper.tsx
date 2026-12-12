/**
 * @fork
 * @upstream none
 * @lacks native divs with Tailwind for search field wrapper and scrollable picker panel
 * @considered Icon, VerticalStack
 */

import { type ReactNode } from 'react';
import { PICKER_PANEL } from '../commons/uiUtils.js';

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
