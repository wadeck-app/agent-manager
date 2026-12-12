/**
 * @fork
 * @upstream ScrollList
 * @lacks 'a flex column container with max-width, centered, and gap support; row animations with pulse and rounded corners'
 * @considered VerticalStack
 */

import React from 'react';

interface LogRowWrapperProps {
  rowKey: string;
  isHot: boolean;
  isFocusHot: boolean;
  locatePulse: number;
  focusPulse: number;
  children: React.ReactNode;
}

export function LogRowWrapper({ rowKey, isHot, isFocusHot, locatePulse, focusPulse, children }: LogRowWrapperProps) {
  return (
    <div
      data-row-key={rowKey}
      data-hot={isHot ? 'true' : undefined}
      data-focus-hot={isFocusHot ? 'true' : undefined}
      className={isHot ? 'animate-am-pulse rounded-lg motion-reduce:animate-none' : undefined}
    >
      {children}
    </div>
  );
}
