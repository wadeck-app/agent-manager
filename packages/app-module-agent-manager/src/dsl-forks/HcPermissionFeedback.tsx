/**
 * @fork
 * @upstream FeedbackHost
 * @lacks a flex column container that shrinks without overflowing its parent (min-h-0, shrink), and renders a check icon with custom coloring for feedback status display
 * @considered Card, VerticalStack
 */

import { Check } from 'lucide-react';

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
