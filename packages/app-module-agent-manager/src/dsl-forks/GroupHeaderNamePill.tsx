/**
 * @fork
 * @upstream GroupHeaderNamePill
 * @lacks a text component with border, padding, and pill shape styling
 * @considered Text, Badge
 */

import { Tooltip } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';

const PILL_LOOK = 'rounded-full border border-current px-2 py-0.5 text-am-xs font-semibold truncate';
const TIP_FIT = 'pointer-events-none max-h-screen max-w-96 break-words';

interface GroupHeaderNamePillProps {
  text: string;
  textClass: string;
  title?: string;
}

export function GroupHeaderNamePill({ text, textClass, title }: GroupHeaderNamePillProps): ReactNode {
  return (
    <Tooltip className={TIP_FIT} content={title ?? text} describe={false}>
      <span data-tip-fit="" className={`${PILL_LOOK} ${textClass}`}>
        {text}
      </span>
    </Tooltip>
  );
}
