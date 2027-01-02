import { useEffect, useMemo, useRef } from 'react';
import { HorizontalStack, Tabs, Tooltip, useUrlParam, VerticalStack } from '@wadeck-app/dsl-ui';
import { firstNonEmptyTab, INBOX_TABS, nextNeedingYou, parseTab, tabCounts, tabSessions, type InboxTab } from '#dsl-components/logic/list/inbox.js';
import { herdrLook } from '#dsl-components/logic/list/herdrRow.js';
import { agentId } from '#dsl-components/logic/states.js';
import { tabbableId, useListKeys } from '#dsl-components/ui/hooks.js';
import { detailLine, type ListProps } from '../common.js';
import { useRowLook } from '../row/RowLookContext.js';
import { EmptyNote } from '../EmptyNote.js';
import { Highlight } from '../row/Highlight.js';
import { ListScroll } from './ListScroll.js';
import { OptionShell } from '../row/OptionShell.js';
import { ProjectLabel } from '../row/ProjectLabel.js';
import { RowMarks } from '../row/RowMarks.js';
import { StateIconTip } from '../row/StateIconTip.js';
import { TimeInState } from '../row/TimeInState.js';
import { RowMenuButton } from '../rowactions/RowMenuButton.js';
import { REMOTE_READ_ONLY_REASON } from '#dsl-components/remote/remoteRows.js';
import { useRowMenu } from '../rowactions/useRowMenu.js';

const EMPTY_TEXT: Record<InboxTab, { title: string; hint: string }> = {
  'needs-you': { title: 'Nothing needs you', hint: 'No agent is waiting for a permission or an answer.' },
  done: { title: 'Nothing new is done', hint: 'Finished work you have not looked at yet appears here.' },
  working: { title: 'No agent is working', hint: 'Agents running a turn appear here.' },
  all: { title: 'No session to show', hint: 'Start Claude Code in a terminal and it appears here within 5 seconds.' },
};

/**
 * Triage inbox (Linear Inbox, Superhuman split inbox and GitHub notifications are the inspiration): underlined tabs with counts (Needs you, Done, Working, All;
 * the tab is in the URL, `?tab=`), the row says why (the reason line: what the agent waits for). The counts are those of the rows the search lets through.
 * Option `autoNext` (off by default): when the agent you are on stops needing you (you replied), the next one that needs you opens by itself.
 */
export function InboxList({ sessions, selectedId, onSelect, now, query, searching, options, marks, rowActions }: ListProps) {
  const rowLook = useRowLook();
  const autoNext = options.inbox.autoNext;
  // The "..." menu of every row: flag, unread, pin, mark seen (no groups here: no Move).
  const rowMenu = useRowMenu({ marks, rowActions, onMove: undefined });
  const [tabParam, setTabParam] = useUrlParam('tab');
  const counts = useMemo(() => tabCounts(sessions), [sessions]);
  const tab = parseTab(tabParam) ?? firstNonEmptyTab(counts);
  const rows = useMemo(() => tabSessions(sessions, tab), [sessions, tab]);
  const ids = useMemo(() => rows.map(agentId), [rows]);
  const tabbable = tabbableId(ids, selectedId);
  const onKeyDown = useListKeys({ onSelect });

  // autoNext: remember whether the selected session needed you at the previous render; when it no longer does, open the next one that does.
  const previous = useRef<{ id: string; needed: boolean } | undefined>(undefined);
  useEffect(() => {
    if (!autoNext || selectedId === undefined) {
      previous.current = undefined;
      return;
    }
    const current = sessions.find((session) => agentId(session) === selectedId);
    const needs = current?.state === 'needs-you';
    if (previous.current?.id === selectedId && previous.current.needed && !needs) {
      const next = nextNeedingYou(tabSessions(sessions, 'needs-you'), selectedId);
      if (next !== undefined) {
        onSelect(agentId(next));
      }
    }
    previous.current = { id: selectedId, needed: needs };
  }, [autoNext, sessions, selectedId, onSelect]);

  const tabDefs = useMemo(
    () =>
      INBOX_TABS.map((entry) => ({
        key: entry.id,
        label: entry.label,
        count: counts[entry.id],
        attention: entry.id === 'needs-you' && counts[entry.id] > 0,
        children:
          rows.length === 0 ? (
            searching ? (
              <EmptyNote title="No agent in this tab matches the search" hint="Other tabs may hold matches: their counts show it." />
            ) : (
              <EmptyNote {...EMPTY_TEXT[entry.id]} />
            )
          ) : (
            <ListScroll label={`Agents, ${entry.label}`} onKeyDown={onKeyDown}>
              {rows.map((session) => {
                const id = agentId(session);
                const line = detailLine(session);
                return (
                  <OptionShell key={id} session={session} selected={id === selectedId} tabbable={id === tabbable} onSelect={onSelect} multiline look={herdrLook(session.state, session.flagged, session.unread, rowLook)} {...(rowMenu.available ? { onMenu: (anchor: { x: number; y: number }) => rowMenu.open(session, anchor) } : {})}>
                    <HorizontalStack gap="gap-2.5" align="items-start">
                      <StateIconTip session={session} />
                      <VerticalStack gap="gap-1" fill breakWords>
                        {/* One line, never wrapping: name (takes the room), marks as icons, then the age and the "..." button in their fixed columns, so the ages and the buttons of all the rows are vertical axes. */}
                        <HorizontalStack gap="gap-2" align="items-center">
                          <ProjectLabel session={session} selected={id === selectedId} terms={query.terms} line={line} />
                          <RowMarks session={session} iconOnly />
                          <TimeInState session={session} now={now} />
                          {rowMenu.available ? (
                            <RowMenuButton name={session.displayName} onMenu={(anchor) => rowMenu.open(session, anchor)} {...(session.remote === undefined ? {} : { readOnlyReason: REMOTE_READ_ONLY_REASON })} />
                          ) : null}
                        </HorizontalStack>
                        {line !== '' ? (
                          <Tooltip fill content={line} describe={false}>
                            {/* Highlight keeps the search terms visible; a Text inside a Tooltip takes a string, not JSX, so it cannot carry them */}
                            <Highlight text={line} terms={query.terms} />
                          </Tooltip>
                        ) : null}
                      </VerticalStack>
                    </HorizontalStack>
                  </OptionShell>
                );
              })}
            </ListScroll>
          ),
      })),
    [rows, selectedId, tabbable, rowMenu.available, onSelect, rowLook, query.terms, now, onKeyDown, searching, counts],
  );

  return (
    <VerticalStack gap="gap-0" fill>
      {rowMenu.element}
      <Tabs tabs={tabDefs} value={tab} onChange={setTabParam} ariaLabel="Inbox" size="sm" fill wrap />
    </VerticalStack>
  );
}
