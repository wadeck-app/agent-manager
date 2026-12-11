import { IconButton } from '@wadeck-app/dsl-ui';
import { Zap } from 'lucide-react';
import { ARMED_TIP, IDLE_TIP, type PriorityPartProps } from './priorityParts.js';

/** V2: one quiet lightning icon, a toggle. */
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
      icon={<Zap aria-hidden="true" className="h-4 w-4" />}
    />
  );
}
