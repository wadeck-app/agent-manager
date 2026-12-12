/**
 * @fork
 * @upstream ScrollList
 * @lacks 'a flex column container with max-width, centered, and gap support; row animations with pulse and rounded corners'
 * @considered VerticalStack
 */

import React from 'react';

interface LogRowListWrapperProps {
  gap: string;
  children: React.ReactNode;
}

export function LogRowListWrapper({ gap, children }: LogRowListWrapperProps) {
  return (
    <div className={`mx-auto flex w-full max-w-am-log flex-col ${gap}`}>
      {children}
    </div>
  );
}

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
