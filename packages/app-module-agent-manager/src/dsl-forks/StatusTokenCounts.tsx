/**
 * @fork
 * @upstream Badge
 * @lacks 'a focusable badge that shows token counts with icons in a Tooltip (Badge cannot render tokens in with icons inline)'
 * @considered Badge
 */

import type { ReactNode } from 'react';
import { HorizontalStack, Icon, Text, Tooltip } from '@wadeck-app/dsl-ui';
import { chipClass } from '../commons/chipClasses.js';
import { FOCUS_RING } from '../commons/uiUtils.js';

export interface StatusTokenCountsProps {
  parts: string[];
  rows: Array<{ label: string; value: ReactNode }>;
  content: string;
  tokensInFormatted: string | undefined;
  tokensOutFormatted: string | undefined;
  ariaLabel: string;
}

/** Native span to show token counts as a focusable chip with icons. Part of the status row (ContextMeter pair). */
export function StatusTokenCounts({ parts, rows, content, tokensInFormatted, tokensOutFormatted, ariaLabel }: StatusTokenCountsProps) {
  const chipClass_ = `${chipClass('neutral')} ${FOCUS_RING}`;
  return (
    <Tooltip rows={rows} maxWidth="sm" content={content}>
      <span tabIndex={0} aria-label={ariaLabel} className={chipClass_}>
        {tokensInFormatted === undefined ? null : (
          <HorizontalStack gap="gap-0.5">
            <Icon name="arrow-up" size="sm" />
            <Text text={tokensInFormatted} tabular aria-hidden="true" />
          </HorizontalStack>
        )}
        {tokensOutFormatted === undefined ? null : (
          <HorizontalStack gap="gap-0.5">
            <Icon name="arrow-down" size="sm" />
            <Text text={tokensOutFormatted} tabular aria-hidden="true" />
          </HorizontalStack>
        )}
      </span>
    </Tooltip>
  );
}
