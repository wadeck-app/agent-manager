import { useEffect, useMemo, useRef } from 'react';
import { Badge, HorizontalStack, Text, Tooltip, useUrlParam, VerticalStack } from '@wadeck-app/dsl-ui';
import { firstNonEmptyTab, INBOX_TABS, nextNeedingYou, parseTab, tabCounts, tabSessions, type InboxTab } from '../logic/inbox.js';
import { HERDR_ROW_BOX_MULTILINE, herdrLook } from '../logic/herdrRow.js';
import { agentId } from '../logic/states.js';
import { STATE_LOOK } from '../ui/stateLook.js';
import { tabbableId, useListKeys } from '../ui/hooks.js';
import { RowButton } from '../ui/RowButton.js';
import { detailLine, type ListProps } from './common.js';
import { useRowLook } from './RowLookContext.js';
import { EmptyNote } from './EmptyNote.js';
import { Highlight } from './Highlight.js';
import { ListScroll } from './ListScroll.js';
import { OptionShell } from './OptionShell.js';
import { ProjectLabel } from './ProjectLabel.js';
import { RowMarks } from './RowMarks.js';
import { StateIconTip } from './StateIconTip.js';
import { TimeInState } from './TimeInState.js';
import { RowMenuButton } from './RowMenuButton.js';
import { useRowMenu } from './useRowMenu.js';
import { TIP_FIT } from '../ui/tipWrap.js';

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

  const onTabKeys = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const index = INBOX_TABS.findIndex((entry) => entry.id === tab);
    const move = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (move !== 0) {
      event.preventDefault();
      const next = INBOX_TABS[(index + move + INBOX_TABS.length) % INBOX_TABS.length];
      if (next !== undefined) {
        setTabParam(next.id);
        requestAnimationFrame(() => document.getElementById(`inbox-tab-${next.id}`)?.focus());
      }
    }
  };

  return (
    <VerticalStack gap="gap-0" fill>
      {rowMenu.element}
      {/* @formatter:off */}
      <div role="tablist" aria-label="Inbox" onKeyDown={onTabKeys} data-inbox-tabs="">
        <HorizontalStack gap="gap-0" wrap>
          {INBOX_TABS.map((entry) => {
            const active = entry.id === tab;
            const isNeedsYouTab = entry.id === 'needs-you';
            const hasNeedsYouCount = isNeedsYouTab && counts['needs-you'] > 0;
            return (
              <RowButton
                key={entry.id}
                role="tab"
                id={`inbox-tab-${entry.id}`}
                aria-selected={active}
                aria-controls="inbox-panel"
                tabIndex={active ? 0 : -1}
                onClick={() => setTabParam(entry.id)}
                className={`flex min-w-0 flex-auto flex-wrap items-center justify-center gap-x-1 ${active ? 'border-b-2 border-primary font-medium text-content' : 'border-b-2 border-transparent text-muted hover:text-content'} px-1 py-1.5 text-sm`}
              >
                <HorizontalStack gap="gap-1" justify="justify-center" align="items-center">
                  <Text text={entry.label} size="sm" />
                  <Badge
                    label={String(counts[entry.id])}
                    variant={hasNeedsYouCount ? 'danger' : counts[entry.id] === 0 ? 'default' : 'default'}
                    size="xs"
                    tone={hasNeedsYouCount ? 'solid' : counts[entry.id] === 0 ? 'subtle' : 'subtle'}
                  />
                </HorizontalStack>
              </RowButton>
            );
          })}
        </HorizontalStack>
      </div>
      {/* @formatter:on */}
      <div id="inbox-panel" role="tabpanel" aria-labelledby={`inbox-tab-${tab}`}>
        {rows.length === 0 ? (
          searching ? (
            <EmptyNote title="No agent in this tab matches the search" hint="Other tabs may hold matches: their counts show it." />
          ) : (
            <EmptyNote {...EMPTY_TEXT[tab]} />
          )
        ) : (
          <ListScroll label={`Agents, ${INBOX_TABS.find((entry) => entry.id === tab)?.label ?? ''}`} onKeyDown={onKeyDown}>
            {rows.map((session) => {
              const id = agentId(session);
              const line = detailLine(session);
              return (
                <OptionShell key={id} session={session} selected={id === selectedId} tabbable={id === tabbable} onSelect={onSelect} multiline look={herdrLook(session.state, session.flagged, session.unread, rowLook)} {...(rowMenu.available ? { onMenu: (anchor: { x: number; y: number }) => rowMenu.open(session, anchor) } : {})}>
                  <HorizontalStack gap="gap-2.5" align="items-start">
                    <StateIconTip session={session} />
                    <VerticalStack gap="gap-1" fill>
                      {/* One line, never wrapping: name (takes the room), marks as icons, then the age and the "..." button in their fixed columns, so the ages and the buttons of all the rows are vertical axes. */}
                      <HorizontalStack gap="gap-2" align="items-center">
                        <ProjectLabel session={session} selected={id === selectedId} terms={query.terms} line={line} />
                        <RowMarks session={session} iconOnly />
                        <TimeInState session={session} now={now} />
                        {rowMenu.available ? (
                          <RowMenuButton name={session.displayName} onMenu={(anchor) => rowMenu.open(session, anchor)} />
                        ) : null}
                      </HorizontalStack>
                      {line !== '' ? (
                        <Tooltip content={line} describe={false}>
                          {/* Highlight keeps search terms visible but Tooltip + Text combo cannot render JSX in text; left with Highlight for now */}
                          <Highlight text={line} terms={query.terms} />
                        </Tooltip>
                      ) : null}
                    </VerticalStack>
                  </HorizontalStack>
                </OptionShell>
              );
            })}
          </ListScroll>
        )}
      </div>
    </VerticalStack>
  );
}
