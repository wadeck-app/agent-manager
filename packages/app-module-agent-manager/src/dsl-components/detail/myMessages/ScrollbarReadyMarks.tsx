import { ButtonAction, Text, Tooltip, type TooltipRow } from '@wadeck-app/dsl-ui';
import { useEffect, useRef } from 'react';
import { MarkSlot } from '@/dsl-forks/MarkSlot.js';
import { ScrollbarStrip } from '@/dsl-forks/ScrollbarStrip.js';
import { ScrollbarCorner } from '@/dsl-forks/ScrollbarCorner.js';
import { oneLine, type MyMessage } from '@/dsl-components/logic/myMessages.js';
import { clockTime } from '../status/format.js';
import { useJump } from './jumpToMessage.js';
import type { MyMessagesView } from './myMessagesStore.js';
import { useRowGeometry } from './useRowGeometry.js';

/** The longest text of the preview. */
const TIP_CHARS = 400;
const SHORTCUTS = 'F2 in the log goes to the next message you sent, Shift+F2 to the previous one.';

/** What the tooltip says about a mark: that it is a message of yours, when it was sent, and its first lines (cut with an ellipsis by the card). */
function tipOf(item: MyMessage): TooltipRow[] {
  return [...(item.at === undefined ? [] : [{ label: 'Sent', value: clockTime(item.at) }]), { label: 'Your message', value: oneLine(item.text, TIP_CHARS), clamp: 4 as const }];
}

/** IntelliJ error stripe over the scrollbar of the log: a tick per message you sent at its place in the loaded log, a band for the part on screen. */
export function ScrollbarReadyMarks({ view }: { view: MyMessagesView }) {
  const track = useRef<HTMLDivElement | null>(null);
  const { jump, note } = useJump();
  // The message F2 is on, by position in the oldest-first list; undefined before the first step.
  const cursor = useRef<number | undefined>(undefined);
  const items = view.phase === 'ready' ? view.messages.items : [];
  const geometry = useRowGeometry(track, items.map((item) => item.key), true);
  const oldestFirst = [...items].reverse();
  const signature = oldestFirst.map((item) => item.key).join('|');
  useEffect(() => {
    const scroller = track.current?.closest('[data-agent-detail]')?.querySelector<HTMLElement>('[role="log"]');
    if (scroller === null || scroller === undefined) {
      return;
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'F2' || event.ctrlKey || event.altKey || event.metaKey || oldestFirst.length === 0) {
        return;
      }
      event.preventDefault();
      const delta = event.shiftKey ? -1 : 1;
      const last = oldestFirst.length - 1;
      const next = cursor.current === undefined ? (delta === -1 ? last : 0) : Math.min(last, Math.max(0, cursor.current + delta));
      cursor.current = next;
      jump(oldestFirst[next]!.key);
    };
    scroller.addEventListener('keydown', onKey);
    return () => scroller.removeEventListener('keydown', onKey);
    // The list is compared by its keys: the handler reads the list of the render that last changed them.
  }, [signature, jump]);
  const byKey = new Map(items.map((item) => [item.key, item]));
  const missing = geometry.missing > 0 ? ` (${geometry.missing} not drawn in the log)` : '';
  const { hiddenLoaded, olderUnloaded } = view.phase === 'ready' ? view.messages : { hiddenLoaded: 0, olderUnloaded: false };
  const left = `${hiddenLoaded > 0 ? ` ${hiddenLoaded} older ones of the loaded log are not marked.` : ''}${olderUnloaded ? ' Older entries of the log are not loaded: more messages of yours may be there.' : ''}`;
  return (
    <>
      <ScrollbarStrip trackRef={track} ariaLabel="Scrollbar marks of your messages" description={`${items.length} messages you sent${missing}.${left} ${SHORTCUTS}`}>
        {geometry.viewport === undefined ? null : <MarkSlot top={`${geometry.viewport.top * 100}%`} height={`${geometry.viewport.height * 100}%`} look="band" />}
        {geometry.marks.flatMap((mark) => {
          const item = byKey.get(mark.key);
          return item === undefined ? [] : [<MarkSlot key={mark.key} top={`${mark.fraction * 100}%`} look="tick" markKey={mark.key} onPick={() => jump(mark.key)} tip={tipOf(item)} />];
        })}
      </ScrollbarStrip>
      {note === undefined ? null : (
        <ScrollbarCorner>
          <Tooltip content={note} side="left">
            <ButtonAction size="xs" variant="ghost" iconOnly icon="triangle-alert" label="This message is not in the log right now" />
          </Tooltip>
        </ScrollbarCorner>
      )}
      <Text text={note ?? ''} live visuallyHidden />
    </>
  );
}
