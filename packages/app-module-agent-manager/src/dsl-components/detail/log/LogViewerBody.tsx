import { ButtonAction, useAbTest, useRegisterAbTests } from '@wadeck-app/dsl-ui';
import { FOCUS_RING, ThreadDialog, useBackgroundTasks, useChatLayout, useMediaQuery, useMinWidth, useNow } from '../deps.js';
import { ArrowDown } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CHAT_LAYOUTS } from './chatLayouts.js';
import { settlePending, useDelivery, usePending } from '../pending.js';
import { buildRows, mergeSystemRows, toggleOpen } from './grouping.js';
import { drawable, reconcilePending } from './reconcile.js';
import { markQueue } from './queueRows.js';
import { DEFAULT_EMPTY_THINKING_VARIANT, EMPTY_THINKING_VARIANTS, shapeEmptyThinking, type EmptyThinkingVariant } from './emptyThinking.js';
import { hideWebQueueLines } from './webQueue.js';
import { applyFilters, useLogFilters } from './logFilters.js';
import { LogFilterBar } from './LogFilterBar.js';
import { publishFilterSummary } from './filterSummary.js';
import { useRailRequests } from '../railRequest.js';
import { describeRow, type OpenContext } from './rowModel.js';
import { LogBanners } from './LogBanners.js';
import { LocateBanner, locateAnnouncement } from './LocateBanner.js';
import { LogRowList } from './LogRowList.js';
import { LogScrollNotes } from './LogScrollNotes.js';
import { LogSessionContext } from './LogSessionContext.js';
import { publishLogStatus } from '../status/useSessionStatus.js';
import { SubagentAside, type RailTab } from './SubagentAside.js';
import { useSessionGrants } from '../permissions/useSessionGrants.js';
import { PANEL_COLLAPSE_BELOW_PX, PANEL_OPEN_MIN_PX, useSubagentPrefs } from './subagentPrefs.js';
import { flattenSubagents } from './subagentModel.js';
import { callStarted, rowMatches } from './rowMatches.js';
import { useFocusMessage } from './useFocusMessage.js';
import { useLocateCall } from './useLocateCall.js';
import { useLog } from './useLog.js';
import { useLogScroll } from './useLogScroll.js';
import type { LogViewerProps } from './logViewerTypes.js';

export function LogViewerBody({ session, onThreadStarted, focusMessageId }: LogViewerProps) {
  const { state, problem, loadingOlder, retry, loadOlder, loadOlderUntil } = useLog(session.sessionId);
  // The Thread dialog: opened on a message row, closed when it starts the thread (the page then selects it) or is cancelled.
  const [threadAnchor, setThreadAnchor] = useState<{ uuid: string; text: string } | undefined>(undefined);
  const openThread = useCallback((anchor: { uuid: string; text: string }) => setThreadAnchor(anchor), []);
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
  const emptyThinking = useAbTest<EmptyThinkingVariant>({
    id: 'empty-thinking',
    label: 'Empty thinking',
    initial: DEFAULT_EMPTY_THINKING_VARIANT,
    options: Object.fromEntries(EMPTY_THINKING_VARIANTS.map((entry) => [entry.id, { label: entry.label, hint: entry.hint }])) as Record<EmptyThinkingVariant, { label: string; hint: string }>,
  });
  useRegisterAbTests([emptyThinking]);
  const filtered = useMemo(
    () => applyFilters(shapeEmptyThinking(markQueue(hideWebQueueLines(state.entries)), emptyThinking.value), filters.prefs, (entry) => agent !== undefined && entry.kind === 'tool-call' && callStarted(entry, agent)),
    [state.entries, filters.prefs, agent, emptyThinking.value],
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locate.pulse]);

  return (
    <LogSessionContext.Provider value={sessionId}>
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* Hidden by default (the filter button of the header holds the same options); the sentence about unreadable or unsaved choices shows either way. */}
          {state.loaded ? <LogFilterBar feed={filters} filtered={filtered} /> : null}
          <LogBanners subagentsNote={items.length === 0 && state.subagentsNote !== '' ? state.subagentsNote : undefined} anchorNote={anchorNote} problem={problem} loaded={state.loaded} onRetry={retry}>
            <LocateBanner feed={locate} />
            <p role="status" aria-live="polite" className="sr-only">
              {locateAnnouncement(locate)}
            </p>
          </LogBanners>
          <div className="relative min-h-0 flex-1">
            {/* The scroll area is depth level 2 (styles/agents.css). */}
            <div ref={scroller} onScroll={onScroll} role="log" aria-label={`Log of ${session.displayName}`} aria-live="off" tabIndex={0} data-surface-level="2" className={`am-log-font absolute inset-0 flex flex-col overflow-y-auto px-4 py-3 ${FOCUS_RING}`}>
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
            </div>
            {unseen > 0 ? (
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 shadow-lg">
                <ButtonAction variant="primary" size="sm" icon={<ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />} label={`${unseen} new ${unseen === 1 ? 'entry' : 'entries'}`} onClick={toBottom} />
              </span>
            ) : null}
          </div>
        </div>
        {threadAnchor !== undefined && onThreadStarted !== undefined ? <ThreadDialog session={session} anchor={threadAnchor} onClose={() => setThreadAnchor(undefined)} onStarted={onThreadStarted} /> : null}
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
      </div>
    </LogSessionContext.Provider>
  );
}
