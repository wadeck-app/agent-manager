/**
 * @fork
 * @upstream ScrollList
 * @lacks 'a flex column container with max-width, centered, and gap support; row animations with pulse and rounded corners'
 * @considered VerticalStack
 */

import React from 'react';

interface PendingRowWrapperProps {
  children: React.ReactNode;
}

export function PendingRowWrapper({ children }: PendingRowWrapperProps) {
  return (
    <div data-pending="true">
      {children}
    </div>
  );
}
