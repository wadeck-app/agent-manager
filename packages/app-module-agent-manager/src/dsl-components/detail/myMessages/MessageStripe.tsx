import { ButtonAction, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { useRef, useState, type MouseEvent } from 'react';
import { MarkSlot } from '@/dsl-forks/MarkSlot.js';
import { MarkTrack } from '@/dsl-forks/MarkTrack.js';
import { oneLine } from '@/dsl-components/logic/myMessages.js';
import { useJump } from './jumpToMessage.js';
import { NarrowState, narrowStateOf } from './NarrowState.js';
import type { MyMessagesView } from './myMessagesStore.js';
import { useRowGeometry, type RowMark } from './useRowGeometry.js';

/** The longest text of the preview. */
const TIP_CHARS = 400;
/** How close to a tick (a fraction of the ruler) the pointer must be to count as on it. */
const REACH = 0.03;

/** The tick nearest to the pointer, when it is within reach. */
export function tickAt(marks: readonly RowMark[], fraction: number): RowMark | undefined {
  const nearest = marks.reduce<RowMark | undefined>((best, mark) => (best === undefined || Math.abs(mark.fraction - fraction) < Math.abs(best.fraction - fraction) ? mark : best), undefined);
  return nearest !== undefined && Math.abs(nearest.fraction - fraction) <= REACH ? nearest : undefined;
}

/**
 * IntelliJ error stripe: a thin ruler right of the log with one tick per message you sent, at its place in the loaded log, and a lighter band for the part on
 * screen. Hover reads the message under the pointer, a click scrolls the log to it; the arrows on top step to the previous or next message (the F2 of the
 * inspection widget), for the keyboard.
 */
export function MessageStripe({ view }: { view: MyMessagesView }) {
  const track = useRef<HTMLDivElement | null>(null);
  const { jump, note } = useJump();
  const [hover, setHover] = useState<string | undefined>(undefined);
  // The message the arrows are on, by position in the oldest-first list; undefined before the first step.
  const [cursor, setCursor] = useState<number | undefined>(undefined);
  const state = narrowStateOf(view);
  const items = view.phase === 'ready' ? view.messages.items : [];
  const geometry = useRowGeometry(track, items.map((item) => item.key), view.phase === 'ready' && state === undefined);
  if (state !== undefined) {
    return <NarrowState state={state} label="Ruler of your messages" />;
  }
  const oldestFirst = [...items].reverse();
  const byKey = new Map(items.map((item) => [item.key, item]));
  const fractionOf = (event: MouseEvent<HTMLDivElement>): number => {
    const rect = event.currentTarget.getBoundingClientRect();
    return (event.clientY - rect.top) / rect.height;
  };
  const step = (delta: 1 | -1): void => {
    const next = cursor === undefined ? (delta === -1 ? oldestFirst.length - 1 : 0) : Math.min(oldestFirst.length - 1, Math.max(0, cursor + delta));
    setCursor(next);
    jump(oldestFirst[next]!.key);
  };
  const hovered = hover === undefined ? undefined : byKey.get(hover);
  const tip = hovered === undefined ? `${items.length} of your messages${geometry.missing > 0 ? ` (${geometry.missing} not drawn in the log)` : ''}. Hover a tick to read it, click to show it in the log.` : oneLine(hovered.text, TIP_CHARS);
  return (
    <VerticalStack gap="gap-0" align="items-stretch">
      <VerticalStack gap="gap-0" align="items-center">
        <ButtonAction size="xs" variant="ghost" iconOnly icon="chevron-up" label="Previous message of yours" onClick={() => step(-1)} />
        <ButtonAction size="xs" variant="ghost" iconOnly icon="chevron-down" label="Next message of yours" onClick={() => step(1)} />
      </VerticalStack>
      <Tooltip content={tip} side="left" fill>
        <MarkTrack
          trackRef={track}
          kind="stripe"
          ariaLabel="Ruler of your messages"
          onTrackMove={(event) => setHover(tickAt(geometry.marks, fractionOf(event))?.key)}
          onTrackLeave={() => setHover(undefined)}
          onTrackClick={(event) => {
            const tick = tickAt(geometry.marks, fractionOf(event));
            if (tick !== undefined) {
              jump(tick.key);
            }
          }}
        >
          {geometry.viewport === undefined ? null : <MarkSlot top={`${geometry.viewport.top * 100}%`} height={`${geometry.viewport.height * 100}%`} look="band" />}
          {geometry.marks.map((mark) => (
            <MarkSlot key={mark.key} top={`${mark.fraction * 100}%`} look="tick" markKey={mark.key} />
          ))}
        </MarkTrack>
      </Tooltip>
      {note === undefined ? null : (
        <Tooltip content={note} side="left">
          <ButtonAction size="xs" variant="ghost" iconOnly icon="triangle-alert" label="This message is not in the log right now" />
        </Tooltip>
      )}
      <Text text={note ?? ''} live visuallyHidden />
    </VerticalStack>
  );
}
