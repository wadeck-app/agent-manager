/**
 * @fork
 * @upstream SendActionsContainer
 * @lacks a dsl-ui container that wraps arbitrary action elements (buttons) with inline-flex layout and gap spacing
 * @considered HorizontalStack
 */
import type { ReactNode } from 'react';

export function SendActionsWrapper({ children }: { children: ReactNode }) {
  return <span data-send-actions="" className="inline-flex items-center gap-2">{children}</span>;
}
