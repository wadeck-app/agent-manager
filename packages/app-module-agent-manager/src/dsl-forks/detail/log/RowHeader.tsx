/**
 * @fork
 * @upstream RowHeader
 * @lacks a styled clickable row header with flex layout, wrapping chips to their own line under the title on narrow panes, truncation rules for label and summary, and a tooltip on expandable rows; neither HorizontalStack nor Text supports the complex wrapping + truncation + native button role required
 * @considered HorizontalStack, Text
 */

import type { ReactNode } from 'react';
import { Icon, Tooltip } from '@wadeck-app/dsl-ui';
import { FOCUS_RING, TIP_FILL } from '../../../commons/uiUtils.js';
import { ExpandMark } from '../../../commons/ExpandMark.js';
import { TONE_TEXT, LOG_MONO } from '../../../commons/logRowStyles.js';

export interface RowHeaderForkProps {
  expandable: boolean;
  open: boolean;
  onToggle: () => void;
  tooltip?: ReactNode;
  icon: string;
  label: string;
  summary: string;
  tone: 'normal' | 'muted' | 'error';
  trailing?: ReactNode;
}

const ROW_CONTAINER = 'flex w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-left';

export function RowHeader({ expandable, open, onToggle, tooltip, icon, label, summary, tone, trailing }: RowHeaderForkProps) {
  const content: ReactNode = (
    <>
      <ExpandMark open={open} enabled={expandable} />
      <Icon name={icon} size="sm" />&nbsp;
      <span className={`shrink-0 text-sm font-medium ${TONE_TEXT[tone]}`}>{label}</span>
      {open ? <span className="flex-1" /> : <span className={`min-w-[5rem] flex-1 ${expandable ? 'truncate' : 'break-words'} ${LOG_MONO} text-muted`}>{summary}</span>}
      {trailing === undefined ? null : <span className="ml-auto inline-flex shrink-0 items-center whitespace-nowrap">{trailing}</span>}
    </>
  );

  return expandable ? (
    <Tooltip className={TIP_FILL} content={tooltip}>
      <button type="button" data-tip-fill="" aria-expanded={open} onClick={onToggle} className={`${ROW_CONTAINER} rounded px-1 py-0.5 hover:bg-muted-bg ${FOCUS_RING}`}>
        {content}
      </button>
    </Tooltip>
  ) : (
    <div className={`${ROW_CONTAINER} px-1 py-0.5`}>{content}</div>
  );
}
