/**
 * @fork
 * @upstream FloatingNotice
 * @lacks a notice that floats over the top edge of its list without pushing the rows down (absolute overlay); a Banner takes room in the flow
 * @considered Banner, VerticalStack, ToastProvider
 */

import { Banner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';

export interface CustomListHintsProps {
  /** Drop hint message to show (empty string = no hint). */
  dropHint: string;
  /** Whether the list has custom groups (affects empty-state message). */
  hasGroups: boolean;
  /** Children content (the list itself). */
  children: ReactNode;
}

export function CustomListHints({ dropHint, hasGroups, children }: CustomListHintsProps) {
  return (
    <VerticalStack as="div" fill>
      {dropHint !== '' && (
        <div className="absolute inset-x-0 top-0 z-20 px-3 py-1.5" data-drop-hint="">
          <Banner variant="warning">{dropHint}</Banner>
        </div>
      )}
      {!hasGroups && (
        <VerticalStack padding="md" gap="gap-0">
          <Text text="No custom group yet: all the agents are below, ungrouped. Use New group in the toolbar to make one." tone="muted" size="sm" />
        </VerticalStack>
      )}
      {children}
    </VerticalStack>
  );
}
