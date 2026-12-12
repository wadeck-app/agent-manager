/**
 * @fork
 * @upstream FloatingActionBar
 * @lacks a fixed positioned floating bar with animated entry/exit, portal rendering to body, and transition classes for visibility states
 * @considered Dialog, Menu
 */

import { forwardRef, type ComponentType, type ReactNode } from 'react';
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
  testId?: string;
  /** Wrapper drawn inside the portal (the module's style scope): a portal leaves the app root, so the caller supplies it. */
  scope: ComponentType<{ children: ReactNode }>;
}

export const FloatingActionBar = forwardRef<HTMLDivElement, FloatingActionBarProps>(
  function FloatingActionBar(
    { visible, before, actions, trailing, left, bottom, shown, ariaLabel, testId = 'batch-popup-strip', scope: Scope },
    barRef,
  ) {
    if (!visible) {
      return null;
    }

    // @formatter:off
    const barClassName = `pointer-events-auto flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl px-3 py-1.5 transition-all duration-200 ease-out ${shown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`;
    const surfaceClass = 'bg-zinc-50 shadow-lg dark:bg-zinc-900 dark:shadow-xl dark:shadow-black/40';
    // @formatter:on

    return createPortal(
      <Scope>
        <div data-testid={testId} className="pointer-events-none fixed z-40 flex justify-center px-2" style={{ left, right: 0, bottom }}>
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
        </div>
      </Scope>,
      document.body,
    );
  },
);
