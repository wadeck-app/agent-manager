import { useEffect, useRef, type KeyboardEvent, type MutableRefObject } from 'react';
import { stepGroupIds } from '#dsl-components/logic/list/customGroups.js';
import type { GroupsApi } from '../common.js';

/** The element to focus once the list was redrawn after a keyboard move (the row or header moved in the DOM and the browser drops its focus). */
export type RefocusTarget = { attribute: 'data-session-id' | 'data-group-id'; value: string } | undefined;

/** The ref of the element to refocus after a keyboard move; the focus is given back as soon as the element exists again. */
export function useRefocus(): MutableRefObject<RefocusTarget> {
  const refocus = useRef<RefocusTarget>(undefined);
  useEffect(() => {
    const target = refocus.current;
    if (target !== undefined) {
      const element = document.querySelector<HTMLElement>(`[${target.attribute}="${CSS.escape(target.value)}"]`);
      if (element !== null) {
        element.focus();
        refocus.current = undefined;
      }
    }
  });
  return refocus;
}

/** Alt+Up / Alt+Down on a focused group header: moves the group one step among the groups. True when the event was on a header (handled, even at the end of the list). */
export function reorderHeaderByKey(event: KeyboardEvent<HTMLElement>, step: -1 | 1, groups: GroupsApi, refocus: MutableRefObject<RefocusTarget>): boolean {
  const header = (event.target as HTMLElement).closest<HTMLElement>('[data-group-id]');
  const headerId = header?.dataset['groupId'];
  if (headerId === undefined || event.target !== header) {
    return false;
  }
  event.preventDefault();
  const ids = stepGroupIds(groups.groups, headerId, step);
  if (ids !== undefined) {
    refocus.current = { attribute: 'data-group-id', value: headerId };
    groups.reorder(ids);
  }
  return true;
}

/** Alt+Up / Alt+Down on a focused agent: moves it one step inside its group (`members`: the ids of the group in display order). Nothing happens at either end. */
export function moveMemberByKey(groups: GroupsApi, refocus: MutableRefObject<RefocusTarget>, id: string, groupId: string, members: readonly string[], step: -1 | 1): void {
  const at = members.indexOf(id);
  const to = at + step;
  if (at >= 0 && to >= 0 && to < members.length) {
    refocus.current = { attribute: 'data-session-id', value: id };
    // Up: before the previous member. Down: before the one after the next (the end of the group when there is none).
    groups.move(id, groupId, step === -1 ? (members[to] ?? null) : (members[to + 1] ?? null));
  }
}

/** The keys of a foldable header: Right opens, Left closes, Enter and Space toggle. True when the key was one of them (handled; Enter and Space do not reach the list). */
export function toggleKey(event: KeyboardEvent<HTMLElement>, open: boolean, onToggle: (open: boolean) => void): boolean {
  if (event.key === 'ArrowRight' && !open) {
    event.preventDefault();
    onToggle(true);
    return true;
  }
  if (event.key === 'ArrowLeft' && open) {
    event.preventDefault();
    onToggle(false);
    return true;
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    event.stopPropagation();
    onToggle(!open);
    return true;
  }
  return false;
}
