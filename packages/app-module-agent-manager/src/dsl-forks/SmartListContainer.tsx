/**
 * @fork
 * @upstream none
 * @lacks a plain flex-column div with gap-1.5 and the data-folder-picker attribute the folder picker reads, with no row focus handling
 * @considered VerticalStack
 */

import { type ReactNode } from 'react';

export interface SmartListContainerProps {
  children: ReactNode;
}

export function SmartListContainer({ children }: SmartListContainerProps) {
  return (
    <div className="flex flex-col gap-1.5" data-folder-picker="smart">
      {children}
    </div>
  );
}
