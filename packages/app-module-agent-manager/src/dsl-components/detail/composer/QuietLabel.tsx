import { FOCUS_RING, RowButton, Tooltip } from '../deps.js';
import { ARMED_TIP, IDLE_TIP, PRIORITY_NAME, type PriorityPartProps } from './priorityParts.js';

const LABEL_BUTTON = `rounded px-1.5 py-0.5 text-xs hover:bg-muted-bg ${FOCUS_RING}`;

/** V3: a tiny word that flips. */
export function QuietLabel({ priority, onChange, disabled }: PriorityPartProps) {
  const armed = priority === 'now';
  return (
    <Tooltip content={armed ? ARMED_TIP : IDLE_TIP}>
      <RowButton type="button" aria-label={PRIORITY_NAME} aria-pressed={armed} disabled={disabled} className={`${LABEL_BUTTON} ${armed ? 'text-warning-text' : 'text-muted'}`} onClick={() => onChange(armed ? 'next' : 'now')}>
        {armed ? 'interrupt' : 'after step'}
      </RowButton>
    </Tooltip>
  );
}
