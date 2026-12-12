/**
 * @fork
 * @upstream ToolbarCount
 * @lacks a count display that shows abbreviated number on tight screens but full text to screen readers using aria-hidden and hidden attributes for selective visibility
 * @considered Text, Tooltip (but neither supports aria-hidden or hidden attributes for accessibility control)
 */

import { Tooltip } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';

export interface ToolbarCountDisplayProps {
  count: number;
  countText: string;
  shortCount: boolean;
  tooltipContent?: string;
}

/** Renders count with abbreviated display on tight screens, full text to screen readers. */
export function ToolbarCountDisplay({ count, countText, shortCount, tooltipContent }: ToolbarCountDisplayProps): ReactNode {
  return (
    <Tooltip content={tooltipContent} describe={false}>
      <span>
        {shortCount ? (
          <>
            <span aria-hidden="true">{count}</span>
            <span hidden>{countText}</span>
          </>
        ) : (
          countText
        )}
      </span>
    </Tooltip>
  );
}
