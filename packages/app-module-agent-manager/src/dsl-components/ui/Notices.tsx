import { ButtonAction, IconButton } from '@wadeck-app/dsl-ui';
import { TriangleAlert } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { dismissNotice, isDismissed, readDismissed, restoreNotices, worstTone, type NoticeItem, type StoreResult } from '../logic/notices.js';
import { plural } from '../shared.js';
import { CountBadge, type CountTone } from './CountBadge.js';
import { NoticeRow } from './NoticeRow.js';
import { PanelPopover } from './PanelPopover.js';

const NOTICES_ALERT = 'm-2 rounded border border-warning bg-warning-bg px-2 py-1 text-xs text-warning-text';

/** Colour of the icon and of the count badge, by the worst severity of the active notices. */
const BUTTON_TONE: Record<'error' | 'warning' | 'info', string> = {
  error: 'text-danger-text',
  warning: 'text-warning-text',
  info: 'text-info-text',
};

/** The corner badge by severity: tinted token pair, a border of the severity, and a ring in the surface colour that separates it from the icon under it. */
const BADGE_TONE: Record<'error' | 'warning' | 'info', CountTone> = { error: 'danger', warning: 'warning', info: 'info' };

/** One or two digits fit the 16 px badge; above 9 it reads "9+" (the button name keeps the real number). */
const badgeText = (count: number): string => (count > 9 ? '9+' : String(count));

/** The panel width: 520 px, or the window minus a 12 px margin each side. */
const PANEL_WIDTH = 'w-[min(520px,calc(100vw-1.5rem))]';

const notRemembered =(result: StoreResult): string => (result.stored ? '' : result.reason);

/**
 * The notices of a page behind ONE icon button (a warning triangle with a count), shown only while at least one notice is active. The panel under it lists
 * them as compact rows. A dismissal is remembered per message text for the browser session (a changed message comes back); when the browser refuses to
 * store it the panel says so (the notice stays hidden until the next reload).
 */
export function NoticesButton({ items }: { items: readonly NoticeItem[] }) {
  const [initial] = useState(readDismissed);
  const [dismissed, setDismissed] = useState<string[]>(initial.dismissed);
  const [problem, setProblem] = useState('');
  const [open, setOpen] = useState(false);
  const remember = useCallback((result: StoreResult): void => {
    const reason = notRemembered(result);
    if (reason !== '') {
      setProblem(reason);
    }
  }, []);
  const dismiss = useCallback(
    (item: NoticeItem): void => {
      if (item.onDismiss !== undefined) {
        item.onDismiss();
        return;
      }
      remember(dismissNotice(item));
      setDismissed((previous) => [...previous.filter((entry) => entry !== item.details), item.details]);
    },
    [remember],
  );
  const visible = useMemo(() => items.filter((item) => !isDismissed(item, dismissed)), [items, dismissed]);
  const hidden = items.filter((item) => isDismissed(item, dismissed)).length;
  if (visible.length === 0) {
    return null;
  }
  const tone = worstTone(visible);
  const count = plural(visible.length, 'notice', 'notices');
  const trigger = (
    <IconButton
      size="icon-xs"
      variant={open ? 'neutral' : 'ghost'}
      aria-label={count}
      aria-expanded={open}
      className={`relative ${BUTTON_TONE[tone]}`}
      icon={
        <>
          <TriangleAlert aria-hidden="true" className="h-4 w-4" />
          {/* On the top right corner, mostly outside the icon-xs button so it never covers the triangle (the toolbar has room above and beside it, nothing clips it). */}
          <CountBadge data-notice-count="" aria-hidden="true" tone={BADGE_TONE[tone]} className="pointer-events-none absolute -right-2 -top-2 ring-2 ring-surface">
            {badgeText(visible.length)}
          </CountBadge>
        </>
      }
    />
  );
  return (
    <div data-notices="" className="relative flex">
      {/* An overlay out of the flow, anchored under the button and right-aligned to it; the popover keeps it inside the window. */}
      <PanelPopover
        trigger={trigger}
        open={open}
        onOpenChange={setOpen}
        label="Notices"
        focusOnOpen="[data-am-popover]"
        align="end"
        focusable
        className={`flex max-h-[70vh] ${PANEL_WIDTH} flex-col overflow-hidden text-content`}
      >
        {initial.problem !== '' ? (
          <p role="alert" className={NOTICES_ALERT}>
            {`Dismissals not read: ${initial.problem}.`}
          </p>
        ) : null}
        {problem !== '' ? (
          <p role="alert" className={NOTICES_ALERT}>
            {`Not remembered: this browser refuses to store the dismissal (${problem}). The notice comes back after a reload.`}
          </p>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div role="list" className="flex flex-col">
            {visible.map((item) => (
              <NoticeRow key={item.key} item={item} onDismiss={dismiss} />
            ))}
          </div>
        </div>
        {hidden > 0 || visible.length > 1 ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-2 py-1.5">
            {hidden > 0 ? (
              <ButtonAction
                variant="secondary"
                size="sm"
                label={`Restore ${hidden} dismissed`}
                onClick={() => {
                  remember(restoreNotices());
                  setDismissed([]);
                }}
              />
            ) : null}
            {visible.length > 1 ? <ButtonAction variant="secondary" size="sm" label="Dismiss all" onClick={() => visible.forEach(dismiss)} /> : null}
          </div>
        ) : null}
      </PanelPopover>
      {/* Announced without opening the panel: an error assertively, the rest politely. */}
      <span role={tone === 'error' ? 'alert' : 'status'} className="sr-only">
        {count}
      </span>
    </div>
  );
}
