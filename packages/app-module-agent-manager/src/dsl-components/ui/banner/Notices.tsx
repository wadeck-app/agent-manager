import { Banner, ButtonAction, HorizontalStack, IconButton, NoticeList, NoticeRow, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useCallback, useMemo, useState } from 'react';
import { dismissNotice, isDismissed, noticeRowProps, readDismissed, restoreNotices, worstTone, type NoticeItem, type StoreResult } from '#dsl-components/logic/notices.js';
import { plural } from '#dsl-components/shared.js';
import { PanelPopover } from '../popup/PanelPopover.js';

/** One or two digits fit the 16 px badge; above 9 it reads "9+" (the button name keeps the real number). */
const badgeText = (count: number): string => (count > 9 ? '9+' : String(count));

const notRemembered = (result: StoreResult): string => (result.stored ? '' : result.reason);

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
      icon="triangle-alert"
      badge={badgeText(visible.length)}
    />
  );
  return (
    <VerticalStack data-notices="" as="div">
      {/* An overlay out of the flow, anchored under the button and right-aligned to it; the popover keeps it inside the window. */}
      <PanelPopover
        trigger={trigger}
        open={open}
        onOpenChange={setOpen}
        label="Notices"
        focusOnOpen="[data-am-popover]"
        align="end"
        focusable
        width="lg"
        maxHeight="screen"
      >
        <VerticalStack gap="gap-0">
          {initial.problem !== '' ? (
            <Banner variant="warning" announce="alert">
              {`Dismissals not read: ${initial.problem}.`}
            </Banner>
          ) : null}
          {problem !== '' ? (
            <Banner variant="warning" announce="alert">
              {`Not remembered: this browser refuses to store the dismissal (${problem}). The notice comes back after a reload.`}
            </Banner>
          ) : null}
          <NoticeList ariaLabel="Notices">
            {visible.map((item) => (
              <NoticeRow key={item.key} {...noticeRowProps(item, dismiss)} />
            ))}
          </NoticeList>
          {hidden > 0 || visible.length > 1 ? (
            <HorizontalStack justify="justify-end" wrap gap="gap-2" padding="sm">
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
            </HorizontalStack>
          ) : null}
        </VerticalStack>
      </PanelPopover>
      {/* Announced without opening the panel as a polite status region, or assertive (alert) when there is an error. */}
      <Text text={count} visuallyHidden live={tone === 'error' ? 'assertive' : true} />
    </VerticalStack>
  );
}
