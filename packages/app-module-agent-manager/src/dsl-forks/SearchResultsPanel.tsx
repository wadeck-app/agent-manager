/**
 * @fork
 * @upstream SearchableList
 * @lacks a fixed-height scrollable list container with keyboard navigation callbacks and a search field with icon
 * @considered SearchBar, FieldText, ScrollArea
 */
import { type KeyboardEvent, type ReactNode } from 'react';

export interface SearchPanelAndFieldProps {
  children: ReactNode;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  searchFieldChildren: ReactNode;
}

export function SearchPanelAndField({ children, onKeyDown, searchFieldChildren }: SearchPanelAndFieldProps) {
  return (
    <>
      <div className="relative">
        {searchFieldChildren}
      </div>
      <div onKeyDown={onKeyDown} className="h-72 overflow-auto rounded border border-border bg-surface">
        {children}
      </div>
    </>
  );
}
