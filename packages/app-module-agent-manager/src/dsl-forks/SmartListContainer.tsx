/**
 * @fork
 * @upstream VerticalStack
 * @lacks a vertical list container with flex gap styling and data attribute for semantic folder picker
 * @considered VerticalStack, Container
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
