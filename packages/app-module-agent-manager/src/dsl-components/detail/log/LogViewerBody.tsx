import { ButtonAction, Icon, HorizontalStack, VerticalStack, Text } from '@wadeck-app/dsl-ui';
import { useChatLayout, useMediaQuery, useMinWidth, useNow } from '../deps.js';
import { ScrollLog } from '#dsl-forks/detail/log/ScrollLog.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ThreadLink } from './thread/ThreadLink.js';
import { useThreadParam } from './thread/useThreadParam.js';
import { CHAT_LAYOUTS } from './frame/chatLayouts.js';
import { settlePending, useDelivery, usePending } from '../pending.js';
import { buildRows, mergeSystemRows, toggleOpen } from './rows/grouping.js';
import { drawable, reconcilePending } from './send/reconcile.js';
import { markQueue } from './send/queueRows.js';
import { foldEmptyThinking } from './rows/emptyThinking.js';
import { hideWebQueueLines } from './send/webQueue.js';
import { applyFilters, useLogFilters } from './filters/logFilters.js';
import { LogFilterBar } from './filters/LogFilterBar.js';
import { publishFilterSummary } from './filters/filterSummary.js';
import { useRailRequests } from '../railRequest.js';
import { describeRow, type OpenContext } from './rows/rowModel.js';
import { LogBanners } from './LogBanners.js';
import { LocateBanner, locateAnnouncement } from './tools/LocateBanner.js';
import { LogRowList } from './LogRowList.js';
import { LogScrollNotes } from './LogScrollNotes.js';
import { LogSessionContext } from './LogSessionContext.js';
import { publishLogStatus } from '../status/model/useSessionStatus.js';
import { SubagentAside, type RailTab } from './subagents/SubagentAside.js';
import { useBackgroundTasks } from './subagents/useBackgroundTasks.js';
import { useSessionGrants } from '../permissions/grants/useSessionGrants.js';
import { PANEL_COLLAPSE_BELOW_PX, PANEL_OPEN_MIN_PX, useSubagentPrefs } from './subagents/subagentPrefs.js';
import { flattenSubagents } from './subagents/subagentModel.js';
import { callStarted, rowMatches } from './rows/rowMatches.js';
import { useFocusMessage } from './thread/useFocusMessage.js';
import { useLocateCall } from './tools/useLocateCall.js';
import { useLog } from './useLog.js';
import { useLogScroll } from './useLogScroll.js';
import { ScrollbarMarks } from '../myMessages/ScrollbarMarks.js';
import { usePublishMyMessages } from '../myMessages/usePublishMyMessages.js';
import type { LogViewerProps } from './logViewerTypes.js';

export function LogViewerBody({ session, onThreadStarted, focusMessageId }: LogViewerProps) {
  const { state, problem, loadingOlder, retry, loadOlder, loadOlderUntil } = useLog(session.sessionId);
  // The Thread dialog is the address (?thread=<message id>): a row opens it, ThreadLink draws it.
  const thread = useThreadParam();
  const openThread = useCallback((anchor: { uuid: string }) => thread.open(anchor.uuid), [thread.open]);
  const now = useNow(15_000);
  // The header (outside this component) shows the live status line data: hand it each answer, and forget it when this session is left.
  const sessionId = session.sessionId;
  useEffect(() => {
    publishLogStatus(sessionId, state.status);
  }, [sessionId, state.status]);
  useEffect(() => () => publishLogStatus(sessionId, undefined), [sessionId]);
  // The panel starts collapsed on a window narrower than PANEL_OPEN_MIN_PX (the log keeps its room) until the user chooses; the choice is remembered.
  const roomy = useMinWidth(PANEL_OPEN_MIN_PX);
  // Under PANEL_COLLAPSE_BELOW_PX the panel is collapsed whatever was saved on a wider window (it would leave the log a sliver): opening it there is for this view only and is not saved.
  const narrow = useMediaQuery(`(max-width: ${PANEL_COLLAPSE_BELOW_PX - 1}px)`);
  const { prefs, change: changePrefs, problem: prefsProblem, dismissProblem } = useSubagentPrefs();
  // A selection (a click on a sub-agent, a search for its call) must be seen: a collapsed panel opens for it WITHOUT touching the saved preference. Collapsing or
  // opening it by hand is the user's choice and is saved.
  const [forcedOpen, setForcedOpen] = useState(false);
  const grants = useSessionGrants(session);
  // The tab the user chose; until then the sub-agents when there are some, else the permissions.
  const [chosenTab, setChosenTab] = useState<RailTab | undefined>(undefined);
  const pending = usePending(session.sessionId);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());

  const { echoed, waiting } = useMemo(() => reconcilePending(state.entries, pending), [state.entries, pending]);
  useEffect(() => {
    for (const message of echoed) {
      settlePending(session.sessionId, message.messageId);
    }
  }, [echoed, session.sessionId]);

  const delivery = useDelivery(session.sessionId);
  const deliveryOf = useCallback((messageId: string) => delivery.get(messageId), [delivery]);
  // The queue lines of a message sent from here are redundant with its bubble: not drawn.
  const shownPending = useMemo(() => drawable(waiting, now), [waiting, now]);
  const toggle = useCallback((key: string) => setOpen((current) => toggleOpen(current, key)), []);
  const context = useMemo<OpenContext>(() => ({ isOpen: (key) => open.has(key), toggle }), [open, toggle]);
  // A call that failed makes the sub-agent it started count as failed, whatever the meta of the sub-agent says.
  const failedCalls = useMemo(() => new Set(state.entries.flatMap((entry) => (entry.kind === 'tool-call' && entry.status === 'error' ? [entry.id] : []))), [state.entries]);
  const items = useMemo(() => flattenSubagents(state.subagents, failedCalls), [state.subagents, failedCalls]);
  // Read again when the log poll moves its cursor (new entries): a task started or ended meanwhile shows up.
  const background = useBackgroundTasks(session.sessionId, state.cursor);
  const locate = useLocateCall({ sessionId: session.sessionId, entries: state.entries, items, loadOlderUntil });
  useEffect(() => {
    if (locate.selectedId !== undefined) {
      setForcedOpen(true);
    }
  }, [locate.selectedId]);
  const agent = useMemo(() => (locate.selectedId === undefined ? undefined : items.find((item) => item.dto.agentId === locate.selectedId)?.dto), [locate.selectedId, items]);
  // The filters (hooks, tools, agent messages) apply to the entries before they become rows. The call that started the selected sub-agent stays whatever they say:
  // a click on the panel must always have a row to show. The queue lines of a message sent from here are redundant with its bubble: not drawn.
  const filters = useLogFilters();
  const filtered = useMemo(
    () => applyFilters(foldEmptyThinking(markQueue(hideWebQueueLines(state.entries))), filters.prefs, (entry) => agent !== undefined && entry.kind === 'tool-call' && callStarted(entry, agent)),
    [state.entries, filters.prefs, agent],
  );
  const rows = useMemo(() => mergeSystemRows(buildRows(filtered.entries, filters.grouped)), [filtered.entries, filters.grouped]);
  const chatLayout = CHAT_LAYOUTS[useChatLayout()];
  // The header owns the filter button: it counts with what this log loaded.
  const { counts, hidden, hiddenTotal } = filtered;
  useEffect(() => {
    if (state.loaded) {
      publishFilterSummary(sessionId, { counts, hidden, hiddenTotal });
    }
  }, [sessionId, state.loaded, counts, hidden, hiddenTotal]);
  useEffect(() => () => publishFilterSummary(sessionId, undefined), [sessionId]);
  // The blocked chip of the header asks for the Permissions tab: open it, even when the panel is collapsed (without touching the saved choice).
  useRailRequests(sessionId, (tab) => {
    setChosenTab(tab);
    setForcedOpen(true);
  });
  // The rows of the call that started the selected sub-agent: highlighted once it is shown (not while it is being looked for).
  const subagentHot = useMemo(() => new Set(agent === undefined || locate.state.phase !== 'found' ? [] : rows.filter((row) => rowMatches(row, agent)).map((row) => row.key)), [agent, rows, locate.state.phase]);

  const { scroller, onScroll, toBottom, requestOlder, unseen } = useLogScroll({ state, loadingOlder, loadOlder, waitingCount: waiting.length });
  // The messages the person sent, for the marks on the scrollbar.
  usePublishMyMessages({ sessionId, loaded: state.loaded, entries: state.entries, rows, olderCursor: state.olderCursor, problem });
  const { focusRowKey, focusPulse, anchorNote, hot } = useFocusMessage({ focusMessageId, rows, loaded: state.loaded, olderCursor: state.olderCursor, loadOlderUntil, scroller, subagentHot });

  // The call comes into view, every time it is shown (a second click on the same sub-agent shows it again). A group of calls that holds it opens.
  useEffect(() => {
    if (locate.pulse === 0 || agent === undefined) {
      return;
    }
    setOpen((current) => {
      const next = new Set(current);
      for (const row of rows) {
        if (rowMatches(row, agent)) {
          next.add(row.key);
          if (row.type === 'group') {
            row.calls.filter((call) => callStarted(call, agent)).forEach((call) => next.add(call.key));
          }
        }
      }
      return next;
    });
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // After the open set is rendered: the row is taller once the group opens.
    const frame = window.requestAnimationFrame(() => scroller.current?.querySelector('[data-hot="true"]')?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }));
    return () => window.cancelAnimationFrame(frame);
    // Only a new "shown" event moves the log: the rows and the agent are read as they are at that moment.
  }, [locate.pulse]);

  return (
    <LogSessionContext.Provider value={sessionId}>
      <HorizontalStack fill>
        <VerticalStack fill>
          {/* Hidden by default (the filter button of the header holds the same options); the sentence about unreadable or unsaved choices shows either way. */}
          {state.loaded ? <LogFilterBar feed={filters} filtered={filtered} /> : null}
          <ThreadLink session={session} thread={thread} log={{ state, loadOlderUntil }} onStarted={onThreadStarted} />
          <LogBanners subagentsNote={items.length === 0 && state.subagentsNote !== '' ? state.subagentsNote : undefined} anchorNote={anchorNote} problem={problem} loaded={state.loaded} onRetry={retry}>
            <LocateBanner feed={locate} />
            <Text text={locateAnnouncement(locate)} live visuallyHidden />
          </LogBanners>
          <ScrollLog
            ref={scroller}
            onScroll={onScroll}
            ariaLabel={`Log of ${session.displayName}`}
            overlay={<ScrollbarMarks sessionId={sessionId} />}
            bottomButton={
              unseen > 0 ? <ButtonAction variant="primary" size="sm" icon="arrow-down" label={`${unseen} new ${unseen === 1 ? 'entry' : 'entries'}`} onClick={toBottom} /> : undefined
            }
          >
            <LogScrollNotes session={session} state={state} failed={problem !== undefined} loadingOlder={loadingOlder} onLoadOlder={requestOlder} pendingCount={shownPending.length} rowCount={rows.length} hiddenTotal={hiddenTotal} />
            <LogRowList
              rows={rows}
              // One model per row, built once.
              models={rows.map((row) => describeRow(row, deliveryOf))}
              pending={shownPending}
              open={open}
              onToggle={toggle}
              context={context}
              now={now}
              delivery={delivery}
              hot={hot}
              focusRowKey={focusRowKey}
              focusPulse={focusPulse}
              locatePulse={locate.pulse}
              gap={chatLayout.gap}
              onThread={onThreadStarted === undefined ? undefined : openThread}
            />
          </ScrollLog>
        </VerticalStack>
        {/* The rail always exists: the Permissions tab has something to say for every session (its bypasses, or that there are none). */}
        <SubagentAside
          items={items}
          mode={prefs.mode}
          onMode={(mode) => changePrefs({ mode })}
          order={prefs.order}
          onOrder={(order) => changePrefs({ order })}
          keep={prefs.keep}
          onKeep={(keep) => changePrefs({ keep })}
          selectedId={locate.selectedId}
          phase={locate.phase}
          onSelect={locate.select}
          note={state.subagentsNote}
          background={background}
          session={session}
          grants={grants}
          tab={chosenTab ?? (items.length > 0 ? 'subagents' : 'permissions')}
          onTab={setChosenTab}
          collapsed={(narrow || (prefs.collapsed ?? (items.length === 0 || !roomy))) && !forcedOpen}
          onCollapsed={(collapsed) => {
            if (narrow) {
              setForcedOpen(!collapsed);
              return;
            }
            setForcedOpen(false);
            changePrefs({ collapsed });
          }}
          problem={prefsProblem}
          onDismissProblem={dismissProblem}
        />
      </HorizontalStack>
    </LogSessionContext.Provider>
  );
}
