/**
 * @fork
 * @upstream FloatingActionBar
 * @lacks a fixed positioned floating bar with animated entry/exit, portal rendering to body, and transition classes for visibility states
 * @considered Dialog
 */

import { forwardRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface FloatingActionBarProps {
  /** Whether the bar is visible; triggers the transition animation */
  visible: boolean;
  /** The content to display before the action buttons (e.g., status text) */
  before: ReactNode;
  /** The action buttons in the center */
  actions: ReactNode;
  /** The trailing action (e.g., close button) */
  trailing: ReactNode;
  /** CSS variable for left positioning (e.g., menu inset) */
  left: string;
  /** Pixel distance from the window bottom */
  bottom: number;
  /** Whether the bar has entered the DOM and should show (triggers fade-in) */
  shown: boolean;
  /** Data attributes and aria-label for accessibility */
  ariaLabel: string;
  /** When set, the bar is rendered inside this element (absolute slot of a pane) instead of fixed in the body; `left` and `bottom` then do not apply */
  anchor?: HTMLElement | null;
  testId?: string;
}

export const FloatingActionBar = forwardRef<HTMLDivElement, FloatingActionBarProps>(
  function FloatingActionBar(
    { visible, before, actions, trailing, left, bottom, shown, ariaLabel, anchor, testId = 'batch-popup-strip' },
    barRef,
  ) {
    if (!visible) {
      return null;
    }

    // @formatter:off
    const barClassName = `pointer-events-auto flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl px-3 py-1.5 transition-all duration-200 ease-out ${shown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`;
    const surfaceClass = 'bg-surface shadow-lg dark:shadow-xl dark:shadow-black/40';
    // @formatter:on

    const wrapperClass = anchor === undefined || anchor === null ? 'pointer-events-none fixed z-40 flex justify-center px-2' : 'pointer-events-none flex max-w-full justify-center px-2';
    const wrapperStyle = anchor === undefined || anchor === null ? { left, right: 0, bottom } : undefined;
    return createPortal(
      <div data-testid={testId} className={wrapperClass} style={wrapperStyle}>
        <div
          ref={barRef}
          data-batch-bar=""
          role="toolbar"
          aria-label={ariaLabel}
          className={`${barClassName} ${surfaceClass}`}
        >
          {before}
          {actions}
          <span className="ml-auto">{trailing}</span>
        </div>
      </div>,
      anchor ?? document.body,
    );
  },
);
