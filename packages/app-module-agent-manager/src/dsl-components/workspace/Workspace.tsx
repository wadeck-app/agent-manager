import { SplitPane, useFillContentArea, useUrlParam, VerticalStack } from '@wadeck-app/dsl-ui';
import { PageFontRoot } from '#dsl-forks/PageFontRoot.js';
import { useCallback, useMemo, useRef, useState } from 'react';
import { wireActions, type BackgroundTasksSourceValue, type GrantsSourceValue, type GuardrailsSourceValue, type ModelsSourceValue, type OwnedSourceValue, type PageActions, type RulesSourceValue } from '../detail/permissions/GuardrailsFeedContext.js';
import { LaunchUrlDialog } from '../launch/LaunchUrlDialog.js';
import { OlderSessionsDialog } from '../owned/older/OlderSessionsDialog.js';
import { useSessionParam } from './state/useSessionParam.js';
import { BatchAddBypassUrlDialog } from '../batch/bypass/BatchAddBypassUrlDialog.js';
import { filterSessions, parseQuery } from '../logic/forms/fuzzy.js';
import { agentId } from '../logic/states.js';
import type { CustomGroupDto, ApiError, OwnedSessionDto, SessionRowDto } from '../shared.js';
import { NoticesButton } from '../ui/banner/Notices.js';
import { noticeItemsOf } from './toolbar/noticeItems.js';
import { useNow } from '../ui/hooks.js';
import { DetailPane } from './DetailPane.js';
import { ListColumn } from './list/ListColumn.js';
import { ListFooter } from './list/ListFooter.js';
import { Toolbar } from './toolbar/Toolbar.js';
import { WorkspaceProviders } from './WorkspaceProviders.js';
import { liveThreadCounter } from './state/workspaceModel.js';
import { RemotePeersView } from '../remote/RemotePeersView.js';
import { useRemoteAgents } from './state/useRemoteAgents.js';
import { useCustomGroups } from './state/useCustomGroups.js';
import { useAnchorFocus } from './state/useAnchorFocus.js';
import { useInFlight } from './state/useInFlight.js';
import { useOptimisticRows } from './state/useOptimisticRows.js';
import { useOwnedRows } from './state/useOwnedRows.js';
import { usePagePrefs } from './state/usePagePrefs.js';
import { usePageShortcuts } from './state/usePageShortcuts.js';
import { useSearchNavigation } from './toolbar/useSearchNavigation.js';
import { useSeenWhenOpen, useSessionActions } from './state/useSessionActions.js';

export { SEEN_AFTER_MS } from './state/useSessionActions.js';
export { emptyHint } from './list/ListColumn.js';

export interface WorkspaceProps {
  /** The rows of the page poll, undefined until the first answer. The page owns the one request: the workspace never fetches the list itself. */
  sessions: readonly SessionRowDto[] | undefined;
  userStateError: string;
  /** The custom groups of the page answer (`customGroups`), in display order; the rows say who is in which. Absent: none. */
  customGroups?: readonly CustomGroupDto[];
  hiddenDead: number;
  /** `ownedError` of the page source: why the daemon could not be asked, null when it answered. */
  ownedError: ApiError | null;
  ownedErrorText: string;
  /** The registry files that could not be read (empty when none) and the unreadable guardrails counters: warnings above the list. */
  unreadableText?: string;
  guardrailsErrorText?: string;
  /** Owned sessions that lost their actions because the daemon is down (with the fix), and the unusable owned-sessions.json: persistent warnings. */
  ownedDownText?: string;
  ownedStateErrorText?: string;
  /** The daemon runs another version than the installed build (D62): the sentence with the restart commands; empty when none. */
  daemonStaleText?: string;
  /** The `guardrails` and `grants` (CLI bypasses of the selected session) page sources (Permissions tab), undefined until their first answer, and the page `$refresh`. */
  guardrails?: GuardrailsSourceValue; grants?: GrantsSourceValue; rules?: RulesSourceValue; backgroundTasks?: BackgroundTasksSourceValue; models?: ModelsSourceValue; owned?: OwnedSourceValue;
  /** `onRefresh`: the page `$refresh`. `pageActions`: the runners of the page's `$actions` (the writes of the components, sent by the shell fetcher). */
  onRefresh?: (source?: string) => Promise<void>; pageActions?: PageActions;
}

const NO_GROUPS: readonly CustomGroupDto[] = [];

export function Workspace({ sessions, userStateError, customGroups = NO_GROUPS, hiddenDead, ownedError, ownedErrorText, unreadableText = '', guardrailsErrorText = '', ownedDownText = '', ownedStateErrorText = '', daemonStaleText = '', guardrails, grants, rules, backgroundTasks, models, owned, onRefresh, pageActions }: WorkspaceProps) {
  const root = useRef<HTMLDivElement>(null);
  useFillContentArea(root, 360);
  const now = useNow();
  const optimistic = useOptimisticRows(sessions ?? []);
  // The user's own launch, stop, resume and forget show at once, before the next poll.
  const ownedRows = useOwnedRows(optimistic.rows);
  const { busy, track } = useInFlight();
  // The list writes (pin, seen, marks, groups) are page `$actions` handlers; this hook sits above the feed provider, so it wires them itself (an action the page did not pass says how to wire it).
  const feed = useMemo(() => wireActions(pageActions), [pageActions]);
  const actions = useSessionActions(optimistic, track, feed);
  // The custom groups: the user's own move, rename or reorder shows at once; a refusal is said in the banner and the list goes back to what the server has.
  const grouped = useCustomGroups(ownedRows.rows, customGroups, actions.sendGroupRequest);
  const rows = grouped.rows;
  // Every session the page has: a selected id that is not in it any more is dropped.
  const existingIds = useMemo(() => new Set(rows.map(agentId)), [rows]);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  // The selection handler is defined before anything else that needs the marks request: it reads it through a ref, so it stays the same function across polls.
  const setMarksRef = useRef(actions.setMarks);
  setMarksRef.current = actions.setMarks;
  const loading = sessions === undefined;
  const [showParam, setShowParam] = useUrlParam('show');
  const [sessionParam, setSessionParam] = useSessionParam();
  const selectedId = sessionParam === null || sessionParam === '' ? undefined : sessionParam.toLowerCase();
  const prefs = usePagePrefs();
  const { mode, options } = prefs;
  // The other machines (AGENT-92, read-only rows): `selected` may be one of them; `listRows` is what the lists draw.
  const { remote, listRows, selected } = useRemoteAgents(feed, rows, mode, selectedId);
  // The name of the source of a fork, from the rows of the list (undefined when the source is not listed any more).
  const rowsById = useMemo(() => new Map(rows.map((row) => [row.sessionId.toLowerCase(), row])), [rows]);
  const liveThreads = useMemo(() => liveThreadCounter(rows), [rows]);
  // The search is the same in every mode: it filters the rows before the mode draws them.
  const [searchText, setSearchText] = useState('');
  const query = useMemo(() => parseQuery(searchText), [searchText]);
  const searching = searchText.trim() !== '';
  const shownRows = useMemo(() => (searching ? filterSessions(listRows, query) : listRows), [searching, listRows, query]);
  const [tabParam] = useUrlParam('tab');
  const [helpOpen, setHelpOpen] = useState(false);
  // The footer button opens the New session dialog (?new=1, rendered by LaunchUrlDialog).
  const [, setNewParam] = useUrlParam('new');
  // The footer button opens the "Resume a past session" list; it hands the chosen session to the adoption dialog (AdoptProvider) and closes.
  const [olderOpen, setOlderOpen] = useState(false);

  const { clearAnchorFocus, locateAnchor, focusMessageFor } = useAnchorFocus(selectedId, setSessionParam);
  // Selecting an agent marked unread reads it (the Herdr behavior); marking the OPEN agent unread keeps the mark, because only a selection clears it.
  const select = useCallback(
    (id: string) => {
      clearAnchorFocus();
      setSessionParam(id);
      const row = rowsRef.current.find((candidate) => agentId(candidate) === id);
      if (row?.unread === true) {
        setMarksRef.current(row.sessionId, { unread: false });
      }
    },
    [setSessionParam, clearAnchorFocus],
  );
  // A launched session is listed and selected at once, with no registry file yet (the row says it is starting).
  const { apply: applyOwned } = ownedRows;
  const launched = useCallback(
    (session: OwnedSessionDto) => {
      applyOwned({ kind: 'launched', session });
      setSessionParam(session.id.toLowerCase());
    },
    [applyOwned, setSessionParam],
  );

  // Opening an agent of another machine writes nothing: no seen marker here, none there.
  useSeenWhenOpen(selected?.remote === undefined ? selected : undefined, actions.markSeen);
  usePageShortcuts({
    selectedId,
    select,
    togglePin: () => {
      if (selected !== undefined && selected.remote === undefined) {
        actions.pin(selected, !selected.pinned);
      }
    },
    close: () => setSessionParam(''),
    toggleHelp: () => setHelpOpen((open) => !open),
  });
  const nav = useSearchNavigation({ mode, options, tab: tabParam, rows, shownRows, groups: grouped.api.groups, selectedId, selected, select });

  // The problems of the page, behind the notices button of the toolbar (a short title, detail text, copy fix and dismiss per notice): see ui/banner/Notices.tsx.
  const noticeItems = noticeItemsOf({ modeNotices: prefs.modeNotices, otherNotices: prefs.otherNotices, searchNote: nav.searchNote, clearSearchNote: nav.clearSearchNote, actionError: actions.actionError, clearActionError: () => actions.setActionError(''), texts: { ownedDownText, ownedStateErrorText, daemonStaleText, unreadableText, guardrailsErrorText, userStateError } });
  const withGroups = mode === 'tree' || mode === 'custom';

  return (
    <WorkspaceProviders existingIds={existingIds} daemonDown={ownedError?.code === 'daemon-not-running'} onAdopted={launched} liveThreads={liveThreads} rowLook={prefs.rowLook} onRowLook={prefs.changeRowLook} chatLayout={prefs.chatLayout} onChatLayout={prefs.changeChatLayout} guardrails={guardrails} grants={grants} rules={rules} backgroundTasks={backgroundTasks} models={models} owned={owned} onRefresh={onRefresh} selectedId={selectedId} actions={pageActions}>
      <PageFontRoot fill elementRef={root} data-agent-workspace="" data-surface-level="1">
        <Toolbar
          count={rows.length}
          hiddenDead={hiddenDead}
          show={showParam === 'all' ? 'all' : 'alive'}
          onShow={(value) => setShowParam(value === 'all' ? 'all' : '')}
          mode={mode}
          onMode={prefs.changeMode}
          options={options}
          onOptions={prefs.changeOptions}
          search={{ text: searchText, onText: setSearchText, shown: shownRows.length, total: listRows.length, problems: query.problems, onMove: nav.moveBy, onEnter: nav.openFirst }}
          helpOpen={helpOpen}
          onHelpOpenChange={setHelpOpen}
          detailOpen={selectedId !== undefined}
          notices={<NoticesButton items={noticeItems} />}
          selectableIds={nav.orderedIds()}
        />
        {/* The batch Add bypass dialog is open while the address says so (?bypass=...: logic/urls/bypassUrl.ts), also with no selection after a reload. */}
        <BatchAddBypassUrlDialog rows={rows} loading={loading} />
        <LaunchUrlDialog ownedError={ownedError} ownedErrorText={ownedErrorText} onLaunched={launched} />
        {olderOpen ? <OlderSessionsDialog onClose={() => setOlderOpen(false)} /> : null}
        <VerticalStack fill>
          <SplitPane
            // The key of the first library-less version: users keep the width they chose.
            storageKey="agent-manager.listWidth.v2"
            separatorLabel="Resize the agent list"
            list={
              <>
                {/* The list (or its loading and empty states) takes the room, the footer keeps its own line under it. */}
                <VerticalStack fill>
                  <ListColumn
                    mode={mode}
                    loading={loading}
                    rows={listRows}
                    shownRows={shownRows}
                    hiddenDead={hiddenDead}
                    searching={searching}
                    searchText={searchText}
                    onClearSearch={() => setSearchText('')}
                    orderedRows={nav.orderedRows}
                    list={{ selectedId, onSelect: select, now, query, options, groups: withGroups ? grouped.api : undefined, marks: actions.marksApi, rowActions: actions.rowActionsApi }}
                    groups={grouped.api}
                    onPinMany={actions.pinMany}
                    onSeenMany={actions.seenMany}
                  />
                </VerticalStack>
                {/* The agents of the other machines (AGENT-87): collapsed under the list, nothing is shown as a local agent. */}
                <RemotePeersView state={remote} />
                {/* QA5 F5, checked and kept: New group only where the custom groups are drawn. Groups and Inbox list states (Needs you, Done...) computed from the rows and receive no `groups` api (see the List props above), so a group created from there would not show until the user switched mode. */}
                <ListFooter onNewSession={() => setNewParam('1')} onResumePast={() => setOlderOpen(true)} {...(withGroups ? { onNewGroup: async (name: string) => (await grouped.api.create(name)) !== undefined } : {})} />
              </>
            }
            detail={
              // No room is reserved for the floating batch popup: the reply box keeps its size and place while sessions are selected (the popup floats over the page).
              <VerticalStack fill gap="gap-0">
                <DetailPane
                  selected={selected}
                  selectedId={selectedId}
                  loading={loading}
                  rowCount={rows.length}
                  now={now}
                  busy={busy}
                  sourceName={(sessionId) => rowsById.get(sessionId.toLowerCase())?.displayName}
                  focusMessageId={focusMessageFor(selected?.sessionId)}
                  onClose={() => setSessionParam('')}
                  onTogglePin={(pinned) => selected !== undefined && actions.pin(selected, pinned)}
                  onMarkSeen={() => selected !== undefined && actions.markSeen(selected)}
                  onOwnedChange={applyOwned}
                  onForked={launched}
                  onOpenSource={select}
                  onLocateAnchor={locateAnchor}
                  remoteAsked={!remote.loading}
                  onRemoteSettled={remote.refreshNow}
                />
              </VerticalStack>
            }
            detailOpen={selectedId !== undefined}
          />
        </VerticalStack>
      </PageFontRoot>
    </WorkspaceProviders>
  );
}
