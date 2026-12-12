/**
 * @fork
 * @upstream none
 * @lacks Text with focusable cannot carry role img with a delivery-state aria-label and a reserved width
 * @considered Text, Tooltip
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
