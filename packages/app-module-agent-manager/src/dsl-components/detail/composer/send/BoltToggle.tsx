import { Icon, IconButton } from '@wadeck-app/dsl-ui';
import { ARMED_TIP, IDLE_TIP, type PriorityPartProps } from './priorityParts.js';

/** A quiet lightning icon, a toggle: off by default, armed for ONE message. Same icon size as the transport icon next to it. */
export function BoltToggle({ priority, onChange, disabled }: PriorityPartProps) {
  const armed = priority === 'now';
  return (
    <IconButton
      variant={armed ? 'danger' : 'ghost'}
      aria-label="Interrupt now"
      aria-pressed={armed}
      tooltip={armed ? ARMED_TIP : IDLE_TIP}
      disabled={disabled}
      onClick={() => onChange(armed ? 'next' : 'now')}
      icon="zap"
    />
  );
}
