/**
 * @fork
 * @upstream Badge
 * @lacks a fixed-width text slot with delivery state colour and tooltip for send status
 * @considered Badge, Tooltip, Text
 */

import { Tooltip } from '@wadeck-app/dsl-ui';
import { STATE_SLOT } from '../commons/sendStatusClasses.js';

export interface SendStateLabelForkProps {
  label: string;
  tooltip: string;
  colorClass: string;
}

export function SendStateLabelFork({ label, tooltip, colorClass }: SendStateLabelForkProps) {
  return (
    <Tooltip content={tooltip} describe={false}>
      <span role="img" aria-label={tooltip} tabIndex={0} data-send-slot="delivery" className={`${STATE_SLOT} ${colorClass}`}>
        {label}
      </span>
    </Tooltip>
  );
}
