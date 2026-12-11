import { IconButton } from '@wadeck-app/dsl-ui';
import { Clock, Zap } from 'lucide-react';
import { INTERRUPT_WARNING } from './PriorityControl.js';
import { PRIORITY_NAME, SMALL_ICON, type PriorityPartProps } from './priorityParts.js';

const PAIR_GROUP = 'flex items-center gap-0.5';

/** V5: two small icons, the chosen one highlighted. */
export function IconPair({ priority, onChange, disabled }: PriorityPartProps) {
  return (
    <div role="group" aria-label={PRIORITY_NAME} className={PAIR_GROUP}>
      <IconButton variant="ghost" size="icon-xs" aria-label="After current step" aria-pressed={priority === 'next'} tooltip="After current step: nothing is interrupted" disabled={disabled} className={priority === 'next' ? 'bg-muted-bg' : 'text-muted'} onClick={() => onChange('next')} icon={<Clock aria-hidden="true" className={SMALL_ICON} />} />
      <IconButton variant="ghost" size="icon-xs" aria-label="Interrupt now" aria-pressed={priority === 'now'} tooltip={INTERRUPT_WARNING} disabled={disabled} className={priority === 'now' ? 'bg-warning-bg text-warning-text' : 'text-muted'} onClick={() => onChange('now')} icon={<Zap aria-hidden="true" className={SMALL_ICON} />} />
    </div>
  );
}
