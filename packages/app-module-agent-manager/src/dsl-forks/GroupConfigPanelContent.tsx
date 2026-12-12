/**
 * @fork
 * @upstream GroupConfigPanelContent
 * @lacks a flex layout wrapper for immediate-apply form fields (gap, padding, flex direction) with constrained field width
 * @considered Form, DialogForm
 */

import type { ReactNode } from 'react';

export interface GroupConfigPanelContentProps {
  /** Form submission handler (called by form onSubmit). */
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  /** Form content (fields and buttons). */
  children: ReactNode;
  /** Children for the name row (FieldText and Rename button). */
  nameRowChildren: ReactNode;
}

/**
 * Immediate-apply settings form: form wraps content, layout divs provide flex spacing.
 */
export function GroupConfigPanelContent({ onSubmit, nameRowChildren, children }: GroupConfigPanelContentProps) {
  return (
    <form
      className="flex flex-col gap-3 p-1"
      onSubmit={onSubmit}
    >
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          {nameRowChildren}
        </div>
      </div>
      {children}
    </form>
  );
}
