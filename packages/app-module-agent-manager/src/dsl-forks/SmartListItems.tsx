/**
 * @fork
 * @upstream List
 * @lacks a semantic list container for folder items with aria-label
 * @considered List, VerticalStack
 */

import { type ReactNode } from 'react';

export interface SmartListItemsProps {
  children: ReactNode;
  label: string;
}

export function SmartListItems({ children, label }: SmartListItemsProps) {
  return (
    <ul aria-label={label}>
      {children}
    </ul>
  );
}
