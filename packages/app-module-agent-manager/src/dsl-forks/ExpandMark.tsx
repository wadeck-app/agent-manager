/**
 * @fork
 * @upstream none
 * @lacks a decorative chevron slot of a log row that is always drawn (faint when nothing opens) with aria-hidden and data-expand-mark; Icon has no such open/closed/disabled states
 * @considered Icon, Collapsible, IconButton
 */
import { ChevronDown, ChevronRight } from 'lucide-react';

/** Tailwind class for log icon sizing */
const LOG_ICON = 'h-am-icon-sm w-am-icon-sm shrink-0';

/**
 * The expand chevron of a log row, always drawn so the icons and the text of every row line up. `enabled`: the row opens (right when closed, down when open).
 * Not enabled: there is nothing to open that the line does not already say; the same slot holds a faint right chevron. It is a plain decorative icon (aria-hidden)
 * inside a row that is not a button: no hover, no pointer, no tab stop, no click.
 */
export function ExpandMark({ open, enabled }: { open: boolean; enabled: boolean }) {
  if (!enabled) {
    return <ChevronRight aria-hidden="true" data-expand-mark="off" className={`${LOG_ICON} cursor-default text-muted opacity-30`} />;
  }
  const Chevron = open ? ChevronDown : ChevronRight;
  return <Chevron aria-hidden="true" data-expand-mark={open ? 'open' : 'closed'} className={`${LOG_ICON} text-muted`} />;
}
