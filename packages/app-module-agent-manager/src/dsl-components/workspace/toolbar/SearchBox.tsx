import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Banner, IconButton, SearchBar, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { OPEN_SEARCH_EVENT, type OpenSearchEvent } from '#dsl-components/ui/hooks.js';

export interface SearchBoxProps {
  text: string;
  onText: (text: string) => void;
  /** Agents the search lets through, and the agents there are: "3 of 15". */
  shown: number;
  total: number;
  /** What the user typed that cannot be applied (an unknown state...): shown, never ignored. */
  problems: readonly string[];
  /** ArrowDown (1) and ArrowUp (-1): move the selection through the list. */
  onMove: (step: 1 | -1) => void;
  /** Enter: open the selected (or first) agent and go to its reply box. */
  onEnter: () => void;
  /** Narrow screen: the field hides behind one icon button and opens on a row of its own (Escape or leaving it empty closes it again). */
  compact?: boolean;
}

/**
 * The search box of the toolbar, for every mode (`/` focuses it from anywhere). Typing filters by fuzzy match on name, folder, path and last activity;
 * `state:done`, `project:shop` and `!state:idle` narrow it (own grammar: a typo is reported). Arrows move the selection (the detail follows), Enter goes to the
 * reply box, Escape clears the text and, once empty, leaves the field so the page shortcuts work again.
 */
export function SearchBox({ text, onText, shown, total, problems, onMove, onEnter, compact = false }: SearchBoxProps) {
  
  const problemsId = useId();
  const fieldRef = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState(false);
  // A text or a problem keeps the field visible: an active filter never hides behind a closed field.
  const collapsed = compact && !opened && text === '' && problems.length === 0;
  // The / shortcut finds no field while it is collapsed: it asks the field to open (see focusSearch).
  useEffect(() => {
    const open = (event: Event): void => {
      (event as OpenSearchEvent).detail.handled = true;
      setOpened(true);
    };
    window.addEventListener(OPEN_SEARCH_EVENT, open);
    return () => window.removeEventListener(OPEN_SEARCH_EVENT, open);
  }, []);
  // The field has just appeared because the user asked for it: typing comes next.
  useEffect(() => {
    if (opened && !collapsed) {
      fieldRef.current?.focus();
    }
  }, [opened, collapsed]);
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      onMove(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      onEnter();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (text !== '') {
        onText('');
      } else {
        event.currentTarget.blur();
      }
    }
  };
  if (collapsed) {
    return <IconButton size="icon-xs" variant="ghost" aria-label="Search agents" aria-expanded={false} onClick={() => setOpened(true)} icon="search" />;
  }
  return (
    <VerticalStack gap="gap-1">
      <Tooltip fill content="Search by name, folder, path or last activity. Filters: state:done, project:shop, !state:idle. Press / to focus.">
        <SearchBar
          inputRef={fieldRef}
          size="sm"
          width={compact ? 'full' : 'lg'}
          debounceMs={0}
          value={text}
          onChange={onText}
          ariaLabel="Search agents"
          ariaDescribedBy={problems.length > 0 ? problemsId : undefined}
          invalid={problems.length > 0}
          counter={text !== '' ? `${shown} of ${total}` : undefined}
          data={{ 'agent-search': true, 'surface-level': 2 }}
          onKeyDown={onKeyDown}
          onBlur={() => setOpened(false)}
          placeholder={compact ? 'Search agents' : 'Search agents (press /)'}
        />
      </Tooltip>
      {problems.length > 0 ? (
        <VerticalStack id={problemsId}>
          <Banner variant="warning">{problems.join('. ')}</Banner>
        </VerticalStack>
      ) : null}
    </VerticalStack>
  );
}
