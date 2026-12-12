/**
 * @fork
 * @upstream RoleIndicator
 * @lacks a focusable chip with error styling and icon for role display with tooltip wrapper element
 * @considered ChipButton, Tooltip
 */
import { type ReactNode } from 'react';

export function RoleChipDisplay({ children, ariaLabel, isError }: { children: ReactNode; ariaLabel: string; isError: boolean }) {
  if (isError) {
    return (
      <span tabIndex={0} aria-label={ariaLabel} className="inline-flex items-center gap-1 rounded border border-danger bg-danger-bg px-1.5 py-0.5 text-xs text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {children}
      </span>
    );
  }
  return (
    <span tabIndex={0} aria-label={ariaLabel} className="inline-flex items-center gap-1 rounded border border-border bg-muted-bg px-1.5 py-0.5 text-xs text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      {children}
    </span>
  );
}
