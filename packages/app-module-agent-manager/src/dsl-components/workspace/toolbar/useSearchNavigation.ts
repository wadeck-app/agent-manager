import { useEffect, useMemo, useState } from 'react';
import { navTarget } from '#dsl-components/logic/urls/nav.js';
import { orderedSessionIds } from '#dsl-components/logic/list/order.js';
import { agentId } from '#dsl-components/logic/states.js';
import type { ViewOptions } from '#dsl-components/logic/list/viewOptions.js';
import { MODE_LABEL, type CustomGroupDto, type ModeId, type SessionRowDto } from '#dsl-components/shared.js';
import { focusComposer } from '#dsl-components/ui/hooks.js';

interface SearchNavigationInput {
  mode: ModeId;
  options: ViewOptions;
  /** The Inbox tab (?tab=) decides which rows the Inbox lists, so it decides which rows the search box walks through there. */
  tab: string | null;
  rows: readonly SessionRowDto[];
  /** The rows the search keeps. */
  shownRows: readonly SessionRowDto[];
  groups: readonly CustomGroupDto[];
  selectedId: string | undefined;
  selected: SessionRowDto | undefined;
  select: (id: string) => void;
}

/**
 * The keyboard side of the search box: J and K walk the list in the order of the screen, Enter opens the first match and gives its reply box the focus. When the box
 * could not do what was asked (nothing to open, the reply box cannot take the focus) `searchNote` says it: never a silent no-op.
 */
export function useSearchNavigation({ mode, options, tab, rows, shownRows, groups, selectedId, selected, select }: SearchNavigationInput) {
  const [searchNote, setSearchNote] = useState('');
  // The session whose reply box must take the focus once it exists (the detail pane mounts after the selection changes).
  const [focusWanted, setFocusWanted] = useState<string | undefined>(undefined);

  // Once the reply box of the wanted session exists, it takes the focus. Tried for about half a second (the pane mounts after the selection); a box that cannot
  // take the focus (the session cannot receive messages) or never appears is said, not ignored.
  const selectedSessionId = selected === undefined ? undefined : agentId(selected);
  useEffect(() => {
    if (focusWanted === undefined || selectedSessionId !== focusWanted) {
      return;
    }
    let tries = 0;
    let frame = 0;
    const attempt = (): void => {
      focusComposer();
      if (document.activeElement?.hasAttribute('data-agent-composer') === true) {
        setFocusWanted(undefined);
        return;
      }
      tries += 1;
      if (tries < 30) {
        frame = requestAnimationFrame(attempt);
        return;
      }
      setFocusWanted(undefined);
      const composer = document.querySelector<HTMLTextAreaElement>('[data-agent-composer]');
      setSearchNote(
        composer?.disabled === true
          ? 'The reply box of this agent cannot take the focus because the session cannot receive messages: the message above the box says why.'
          : 'The reply box did not appear, so it could not take the focus. Select the agent again, or reload the page.',
      );
    };
    attempt();
    return () => cancelAnimationFrame(frame);
  }, [focusWanted, selectedSessionId]);

  // The order comes from the data the list is drawn from, not from the DOM: a closed folder or tab would hide its matches from the keyboard.
  const orderedIds = (): string[] => orderedSessionIds(mode, shownRows, options, tab, groups.map((group) => group.id), groups);
  const moveBy = (step: 1 | -1): void => {
    setSearchNote('');
    const target = navTarget(step === 1 ? 'ArrowDown' : 'ArrowUp', orderedIds(), selectedId);
    if (target !== undefined) {
      select(target);
    }
  };
  const openFirst = (): void => {
    setSearchNote('');
    const ids = orderedIds();
    const target = selectedId !== undefined && ids.includes(selectedId) ? selectedId : ids[0];
    if (target === undefined) {
      setSearchNote(
        shownRows.length > 0
          ? `${shownRows.length} agents match, none in the list you are looking at (the ${MODE_LABEL[mode]} view lists only part of them: check the other tabs).`
          : 'No agent matches, so there is nothing to open.',
      );
      return;
    }
    select(target);
    setFocusWanted(target);
  };
  // The rows in the order of the screen first (the batch dialogs list them like the list does), then any other.
  const orderedRows = useMemo(() => {
    const position = new Map(orderedIds().map((id, index) => [id, index]));
    return [...rows].sort((a, b) => (position.get(agentId(a)) ?? Number.MAX_SAFE_INTEGER) - (position.get(agentId(b)) ?? Number.MAX_SAFE_INTEGER));
  }, [rows, shownRows, mode, options, tab, groups]);

  return { searchNote, clearSearchNote: () => setSearchNote(''), orderedIds, moveBy, openFirst, orderedRows };
}
