/**
 * @fork
 * @upstream FeedbackHost
 * @lacks a flex column container that shrinks without overflowing its parent (min-h-0, shrink), and renders a check icon with custom coloring for feedback status display
 * @considered Card, VerticalStack
 */

import { Check } from 'lucide-react';
import { type ReactNode } from 'react';

export interface HcPermissionCardHostProps {
  /** Whether the card body should be visible */
  hasBody: boolean;
  /** Whether a prompt is shown (affects border and background color) */
  hasPrompt: boolean;
  /** The feedback line with the check icon and text, or null */
  feedbackContent: ReactNode;
  /** The prompt component or null */
  promptContent: ReactNode;
}

/**
 * Native host for the permission card that fits the dock without overflowing:
 * min-h-0 and shrink make it shrink inside the parent, with the dialog scrolling in the middle.
 * The header and buttons stay in view.
 */
export function HcPermissionCardHost({ hasBody, hasPrompt, feedbackContent, promptContent }: HcPermissionCardHostProps) {
  if (!hasBody) {
    return null;
  }

  const boxClasses = `flex min-h-0 shrink flex-col gap-1.5 border-t px-4 py-2 ${hasPrompt ? 'border-hue-red bg-hue-red-bg' : 'border-border bg-surface'}`;

  return (
    <section aria-label="Permission request in the terminal" data-hc-permission-card="" className={boxClasses}>
      {feedbackContent}
      {promptContent}
    </section>
  );
}

/**
 * Renders the feedback status with the check icon and green color.
 */
export function HcPermissionFeedback({ text }: { text: string }) {
  return (
    <p role="status" className="flex items-center gap-1.5 text-sm text-content">
      <Check aria-hidden="true" className="h-am-icon-sm w-am-icon-sm shrink-0 text-hue-green" />
      {text}
    </p>
  );
}
