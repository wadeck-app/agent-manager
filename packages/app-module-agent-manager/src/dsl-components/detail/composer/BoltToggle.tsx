import { IconButton } from '@wadeck-app/dsl-ui';
import { Zap } from 'lucide-react';
import { ARMED_TIP, IDLE_TIP, type PriorityPartProps } from './priorityParts.js';
import { FIELD_ROW_ICON } from './TransportPicker.js';

/** A quiet lightning icon, a toggle: off by default, armed for ONE message. Same icon size as the transport icon next to it. */
export function BoltToggle({ priority, onChange, disabled }: PriorityPartProps) {
  const armed = priority === 'now';
  return (
    <IconButton
      variant="ghost"
      aria-label="Interrupt now"
      aria-pressed={armed}
      tooltip={armed ? ARMED_TIP : IDLE_TIP}
      disabled={disabled}
      className={armed ? 'text-warning-text' : 'text-muted'}
      onClick={() => onChange(armed ? 'next' : 'now')}
      icon={<Zap aria-hidden="true" className={FIELD_ROW_ICON} />}
    />
  );
}
