import { ButtonAction, Text, Tooltip, type TooltipRow } from '@wadeck-app/dsl-ui';
import { useEffect, useMemo, useRef } from 'react';
import { useLogMarkPrefs } from '../log/filters/useLogMarkPrefs.js';
import { MarkDot } from '#dsl-forks/MarkDot.js';
import { MarkSlot } from '#dsl-forks/MarkSlot.js';
import { ScrollbarStrip } from '#dsl-forks/ScrollbarStrip.js';
import { ScrollbarCorner } from '#dsl-forks/ScrollbarCorner.js';
import { kindsOf, mergeMarks, type MarkGroup, type PlacedMark } from '#dsl-components/logic/log/logMarks.js';
import { MARK_LOOK, MARK_NAME, type MarkKind, type MarkPrefs } from '#dsl-components/logic/log/logMarkPrefs.js';
import { clockTime } from '../status/model/format.js';
import { useJump } from './jumpToMessage.js';
import type { MyMessagesView } from './myMessagesStore.js';
import { useRowGeometry } from './useRowGeometry.js';

const SHORTCUTS = 'F2 in the log goes to the next message you sent, Shift+F2 to the previous one.';

const dotOf = (kind: MarkKind, prefs: MarkPrefs) => <MarkDot barClass={MARK_LOOK[prefs[kind].color].bar} />;

/** What the tooltip says about a mark: one mark gives its time and text, several give how many there are and a count per kind. Every dot is the colour of the kind. */
function tipOf(group: MarkGroup, prefs: MarkPrefs): TooltipRow[] {
  const { single } = group;
  if (single !== undefined) {
    return [
      ...(single.at === undefined ? [] : [{ label: single.kind === 'user' ? 'Sent' : 'At', value: clockTime(single.at) }]),
      { label: MARK_NAME[single.kind].single, value: <>{dotOf(single.kind, prefs)}{single.text}</>, clamp: 4 as const },
    ];
  }
  return [{ label: 'Marks', value: group.total }, ...kindsOf(group).map((kind) => ({ label: MARK_NAME[kind].plural, value: <>{dotOf(kind, prefs)}{group.counts[kind]}</> }))];
}

/** IntelliJ error stripe over the scrollbar of the log: a tick per message you sent at its place in the loaded log, a band for the part on screen. */
export function ScrollbarReadyMarks({ view }: { view: MyMessagesView }) {
  const track = useRef<HTMLDivElement | null>(null);
  const { jump, note } = useJump();
  // The message F2 is on, by position in the oldest-first list; undefined before the first step.
  const cursor = useRef<number | undefined>(undefined);
  const { prefs } = useLogMarkPrefs();
  const items = view.phase === 'ready' ? view.messages.items : [];
  const shown = useMemo(() => (view.phase === 'ready' ? view.marks.filter((mark) => prefs[mark.kind].show) : []), [view, prefs]);
  const geometry = useRowGeometry(track, shown.map((mark) => mark.key), true);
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
  const groups = useMemo(() => {
    const byKey = new Map(shown.map((mark) => [mark.key, mark]));
    const placed = geometry.marks.flatMap(({ key, fraction }): PlacedMark[] => {
      const mark = byKey.get(key);
      return mark === undefined ? [] : [{ mark, fraction }];
    });
    return mergeMarks(placed, geometry.trackHeight);
  }, [geometry, shown]);
  const missing = geometry.missing > 0 ? ` (${geometry.missing} not drawn in the log)` : '';
  const olderUnloaded = view.phase === 'ready' && view.messages.olderUnloaded;
  const left = olderUnloaded ? ' Older entries of the log are not loaded: more marks may be there.' : '';
  return (
    <>
      <ScrollbarStrip trackRef={track} ariaLabel="Scrollbar marks of the log" description={`${shown.length} marks${missing}.${left} ${SHORTCUTS}`}>
        {geometry.viewport === undefined ? null : <MarkSlot top={`${geometry.viewport.top * 100}%`} height={`${geometry.viewport.height * 100}%`} look="band" />}
        {groups.map((group) => (
          <MarkSlot key={group.key} top={`${group.fraction * 100}%`} look="tick" markKey={group.key} onPick={() => jump(group.key)} tip={tipOf(group, prefs)} barClass={MARK_LOOK[prefs[group.kind].color].bar} />
        ))}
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
