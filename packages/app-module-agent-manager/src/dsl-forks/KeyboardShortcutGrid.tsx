/**
 * @fork
 * @upstream KeyCapList
 * @lacks a two-column grid with one key column sized to the widest key group (never wrapped) and one description column that wraps inside itself; rows that share the columns
 * @considered KeyValueList, DataTable
 */

import type { ReactNode } from 'react';

/** The list of shortcuts: one grid, so every row shares the same key column. */
export function KeyboardShortcutList({ children }: { children: ReactNode }) {
  return (
    <div data-shortcut-list="" style={{ display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)', columnGap: '0.75rem', rowGap: '0.5rem', alignItems: 'start' }}>
      {children}
    </div>
  );
}
