import { IconButton } from '@wadeck-app/dsl-ui';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { FOCUS_RING, PanelPopover, RowButton } from '../deps.js';
import { PRIORITY_NAME, SMALL_ICON, type Priority, type PriorityPartProps } from './priorityParts.js';

const MENU_ITEM = `flex w-full flex-col rounded px-2 py-1.5 text-left text-sm hover:bg-muted-bg ${FOCUS_RING}`;
const MENU_PANEL = 'flex w-64 flex-col gap-0.5 p-1 text-content';

/** V1: a chevron beside Send, a two-item menu. */
export function SplitMenu({ priority, onChange, disabled }: PriorityPartProps) {
  const [open, setOpen] = useState(false);
  const choose = (value: Priority): void => {
    onChange(value);
    setOpen(false);
  };
  const trigger = <IconButton variant="ghost" size="icon-xs" aria-label={PRIORITY_NAME} aria-expanded={open} tooltip="Choose when the agent reads the message" disabled={disabled} icon={<ChevronDown aria-hidden="true" className={SMALL_ICON} />} />;
  return (
    <PanelPopover trigger={trigger} open={open} onOpenChange={setOpen} label={PRIORITY_NAME} focusOnOpen="button" side="top" align="end" className={MENU_PANEL}>
      <RowButton type="button" role="menuitemradio" aria-checked={priority === 'next'} className={MENU_ITEM} onClick={() => choose('next')}>
        <span>After current step</span>
        <span className="text-xs text-muted">Nothing is interrupted. The default.</span>
      </RowButton>
      <RowButton type="button" role="menuitemradio" aria-checked={priority === 'now'} className={MENU_ITEM} onClick={() => choose('now')}>
        <span className={priority === 'now' ? 'text-warning-text' : ''}>Interrupt now</span>
        <span className="text-xs text-muted">Aborts the running tool call. For one message.</span>
      </RowButton>
    </PanelPopover>
  );
}
