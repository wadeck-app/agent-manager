import { act, render } from '@testing-library/react';
import type { KeyboardEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { GroupsApi } from '../common.js';
import { moveMemberByKey, reorderHeaderByKey, toggleKey, useRefocus, type RefocusTarget } from './useGroupKeys.js';

function keyEvent(key: string, target: EventTarget = document.body): KeyboardEvent<HTMLElement> {
  return { key, target, preventDefault: vi.fn(), stopPropagation: vi.fn() } as unknown as KeyboardEvent<HTMLElement>;
}

function api(ids: string[]): GroupsApi & { move: ReturnType<typeof vi.fn>; reorder: ReturnType<typeof vi.fn> } {
  return { groups: ids.map((id) => ({ id })), move: vi.fn(), reorder: vi.fn() } as unknown as GroupsApi & { move: ReturnType<typeof vi.fn>; reorder: ReturnType<typeof vi.fn> };
}

describe('toggleKey', () => {
  it('opens on Right, closes on Left, toggles on Enter and Space', () => {
    const onToggle = vi.fn();
    expect(toggleKey(keyEvent('ArrowRight'), false, onToggle)).toBe(true);
    expect(toggleKey(keyEvent('ArrowLeft'), true, onToggle)).toBe(true);
    expect(toggleKey(keyEvent('Enter'), true, onToggle)).toBe(true);
    expect(toggleKey(keyEvent(' '), false, onToggle)).toBe(true);
    expect(onToggle.mock.calls).toEqual([[true], [false], [false], [true]]);
  });

  it('ignores Right on an open header, Left on a closed one and any other key', () => {
    const onToggle = vi.fn();
    expect(toggleKey(keyEvent('ArrowRight'), true, onToggle)).toBe(false);
    expect(toggleKey(keyEvent('ArrowLeft'), false, onToggle)).toBe(false);
    expect(toggleKey(keyEvent('e'), false, onToggle)).toBe(false);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('keeps Enter and Space from reaching the list', () => {
    const event = keyEvent('Enter');
    toggleKey(event, false, vi.fn());
    expect(event.stopPropagation).toHaveBeenCalled();
  });
});

describe('moveMemberByKey', () => {
  it('moves up before the previous member and down before the one after the next', () => {
    const groups = api(['g']);
    const refocus = { current: undefined as RefocusTarget };
    moveMemberByKey(groups, refocus, 'b', 'g', ['a', 'b', 'c', 'd'], -1);
    moveMemberByKey(groups, refocus, 'b', 'g', ['a', 'b', 'c', 'd'], 1);
    expect(groups.move.mock.calls).toEqual([['b', 'g', 'a'], ['b', 'g', 'd']]);
    expect(refocus.current).toEqual({ attribute: 'data-session-id', value: 'b' });
  });

  it('moves down to the end of the group when nothing follows, and does nothing at either end', () => {
    const groups = api(['g']);
    const refocus = { current: undefined as RefocusTarget };
    moveMemberByKey(groups, refocus, 'b', 'g', ['a', 'b', 'c'], 1);
    moveMemberByKey(groups, refocus, 'a', 'g', ['a', 'b', 'c'], -1);
    moveMemberByKey(groups, refocus, 'c', 'g', ['a', 'b', 'c'], 1);
    expect(groups.move.mock.calls).toEqual([['b', 'g', null]]);
  });
});

describe('reorderHeaderByKey', () => {
  it('reorders when the focus is on a group header, and asks for the focus back on it', () => {
    const header = document.createElement('div');
    header.dataset['groupId'] = 'b';
    const groups = api(['a', 'b', 'c']);
    const refocus = { current: undefined as RefocusTarget };
    expect(reorderHeaderByKey(keyEvent('ArrowUp', header), -1, groups, refocus)).toBe(true);
    expect(groups.reorder).toHaveBeenCalledWith(['b', 'a', 'c']);
    expect(refocus.current).toEqual({ attribute: 'data-group-id', value: 'b' });
  });

  it('handles the key at the end of the list without a request, and leaves a key on a child of the header alone', () => {
    const header = document.createElement('div');
    header.dataset['groupId'] = 'a';
    const child = document.createElement('button');
    header.append(child);
    const groups = api(['a', 'b']);
    const refocus = { current: undefined as RefocusTarget };
    expect(reorderHeaderByKey(keyEvent('ArrowUp', header), -1, groups, refocus)).toBe(true);
    expect(reorderHeaderByKey(keyEvent('ArrowUp', child), -1, groups, refocus)).toBe(false);
    expect(groups.reorder).not.toHaveBeenCalled();
  });
});

describe('useRefocus', () => {
  it('focuses the awaited element once it exists, then forgets it', () => {
    let ref: ReturnType<typeof useRefocus> | undefined;
    function Probe({ show }: { show: boolean }) {
      ref = useRefocus();
      return show ? <button data-session-id="x">x</button> : null;
    }
    const view = render(<Probe show={false} />);
    (ref as NonNullable<typeof ref>).current = { attribute: 'data-session-id', value: 'x' };
    view.rerender(<Probe show={false} />);
    expect((ref as NonNullable<typeof ref>).current).toBeDefined();
    act(() => view.rerender(<Probe show />));
    expect(document.activeElement?.getAttribute('data-session-id')).toBe('x');
    expect((ref as NonNullable<typeof ref>).current).toBeUndefined();
  });
});
