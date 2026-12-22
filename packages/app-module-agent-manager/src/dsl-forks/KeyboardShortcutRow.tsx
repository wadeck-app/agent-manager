/**
 * @fork
 * @upstream KeyCapList
 * @lacks key caps as the label (the label of KeyValueList is a plain string); a row whose two cells fall in the columns of the surrounding grid (display: contents); keys that never wrap
 * @considered KeyValueList, DataTable
 */

import type { ReactNode } from 'react';

/** One shortcut: its row element has no box of its own (display: contents), so its keys and its description fall in the two columns of the list. */
export function KeyboardShortcutRow({ keys, children }: { keys: ReactNode; children: ReactNode }) {
  return (
    <div data-shortcut-row="" style={{ display: 'contents' }}>
      <div data-shortcut-keys="" style={{ display: 'flex', flexWrap: 'nowrap', gap: '0.25rem', whiteSpace: 'nowrap' }}>
        {keys}
      </div>
      <div data-shortcut-text="" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        {children}
      </div>
    </div>
  );
}
