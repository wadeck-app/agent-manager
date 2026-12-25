import { useMemo } from 'react';
import type { ApiError, CustomGroupDto, SessionRowDto } from '../shared.js';
import type { BackgroundTasksSourceValue, GrantsSourceValue, GuardrailsSourceValue, ModelsSourceValue, OwnedSourceValue, FeedActions, RulesSourceValue, SetDefaultTransport } from '../detail/permissions/GuardrailsFeedContext.js';
import { Workspace } from '../workspace/Workspace.js';

export interface AgentWorkspaceProps {
  /** The rows of the page source (`$sources.sessions.sessions`): the page owns the one poll, this component never requests the list. Absent while loading. */
  sessions?: SessionRowDto[];
  /** `$sources.sessions.userStateError`: shown when the pins and seen markers could not be read. */
  userStateError?: string;
  /** `$sources.sessions.customGroups`: the user's groups of agents (the Tree lists them above the workspaces). Absent: none. */
  customGroups?: CustomGroupDto[];
  /** `$sources.sessions.hiddenDead`: ended sessions the filter hides. */
  hiddenDead?: number;
  /** `$sources.sessions.ownedError`: why the agent-manager daemon could not be asked (null when it answered). The New session dialog says it, with the fix. */
  ownedError?: ApiError | null;
  /** `$sources.sessions.ownedErrorText`: message and hint in one line, empty when there is none. */
  ownedErrorText?: string;
  /** `$sources.sessions.unreadableText`: the registry files that could not be read (their sessions are not shown), empty when none. */
  unreadableText?: string;
  /** `$sources.sessions.guardrailsErrorText`: the w-guardrails counters behind the blocked chip could not be read (details on the Guardrails page). */
  guardrailsErrorText?: string;
  /** `$sources.sessions.ownedDownText`: owned sessions are listed but the daemon is down (their actions are missing), with the fix; empty when none. */
  ownedDownText?: string;
  /** `$sources.sessions.ownedStateErrorText`: owned-sessions.json cannot be used while the daemon is down; empty when none. */
  ownedStateErrorText?: string;
  /** `$sources.sessions.daemonStaleText`: "daemon runs X, installed Y: restart it ..." when the running daemon is not the installed build (D62); empty when none. */
  daemonStaleText?: string;
  /** `$sources.guardrails`: the answer of GET /guardrails/overview (the page owns the poll), read by the Permissions tab of the selected agent. Absent while loading; `ok: false` is said in that tab. */
  guardrails?: GuardrailsSourceValue;
  /** `$sources.grants`: the answer of GET /guardrails/sessions/{session}/grants for the session of `?session=` (the plugin's admin CLI), read by the Permissions tab. Absent while loading and when no session is selected; `ok: false` is said in that tab. */
  grants?: GrantsSourceValue;
  /** `$sources.rules`: the answer of GET /guardrails/sessions/{session}/rules for the session of `?session=` (each read starts the plugin's admin CLI, so it is not on the 5 s tick), read by the Permissions tab. Absent while loading and when no session is selected; `ok: false` is said in that tab. */
  rules?: RulesSourceValue;
  /** `$sources.backgroundTasks`: the answer of GET /sessions/{session}/background-tasks for the session of `?session=` (not on the 5 s tick: the log asks for a new read when its cursor moves), read by the log of the selected agent. Absent while loading and when no session is selected. */
  backgroundTasks?: BackgroundTasksSourceValue;
  /** `$sources.models`: the answer of GET /models (the older model versions valid for the provider of the daemon), read by the launch, fork and thread dialogs. Not on the 5 s tick (the daemon reads its env and transcripts): read at mount and again when a dialog opens after a failure. Absent while loading; `ok: false` is said in the Model field. */
  models?: ModelsSourceValue;
  /** `$sources.owned`: the answer of GET /owned (the daemon's record of every owned session), read by the header of the selected agent and the fork and thread dialogs. Not on the 5 s tick: read at mount and again, by the header, when the selection or the owned state of the row changes. Absent while loading; `ok: false` is said in the header. */
  owned?: OwnedSourceValue;
  /**
   * Re-runs the page's sources (here the `guardrails` one, after a bypass was added or revoked). Defaults to the page's `$refresh`, so a page needs no wiring.
   * @ctxDefault $refresh
   */
  onRefresh?: (source?: string) => Promise<void>;
  /**
   * The runner of the page's `$actions.setDefaultTransport` (`$ctx.setDefaultTransport`): the transport picker of the reply box sets the default transport through it, so the shell fetcher
   * sends the request (module CSRF token). Without it the picker says the page is not wired when the user changes the default.
   */
  setDefaultTransport?: SetDefaultTransport;
  /**
   * The runners of the other writes of the page (`$ctx.<name>` of the `$actions` of the same name, sent by the shell fetcher: module CSRF token, PIN dialog): the owned bar (interrupt, stop,
   * resume, forget, permission mode), the "Start the daemon" button and the Permissions tab (revoke, add a bypass). Without one, the component that needs it says the page is not wired.
   */
  interruptOwned?: FeedActions['interruptOwned'];
  stopOwned?: FeedActions['stopOwned'];
  resumeOwned?: FeedActions['resumeOwned'];
  forgetOwned?: FeedActions['forgetOwned'];
  setOwnedPermissionMode?: FeedActions['setOwnedPermissionMode'];
  startDaemon?: FeedActions['startDaemon'];
  revokeBypass?: FeedActions['revokeBypass'];
  addBypass?: FeedActions['addBypass'];
  /**
   * The runners of the writes of the reply box, the batch dialogs and the session list (same rule): send a reply, "Use here" of the transport picker, the batch send, add and remove of bypasses,
   * and the pin, seen, marks and custom group changes of the list.
   */
  sendReply?: FeedActions['sendReply'];
  setSessionTransport?: FeedActions['setSessionTransport'];
  sendBatchReply?: FeedActions['sendBatchReply'];
  addBatchBypass?: FeedActions['addBatchBypass'];
  removeBatchBypass?: FeedActions['removeBatchBypass'];
  markSession?: FeedActions['markSession'];
  setSessionPin?: FeedActions['setSessionPin'];
  setSessionSeen?: FeedActions['setSessionSeen'];
  moveToGroup?: FeedActions['moveToGroup'];
  createGroup?: FeedActions['createGroup'];
  updateGroup?: FeedActions['updateGroup'];
  deleteGroup?: FeedActions['deleteGroup'];
  reorderGroups?: FeedActions['reorderGroups'];
  /**
   * The runners of the last writes (same rule): the New session, Fork and Thread dialogs (`launchOwned`, `forkOwned`), the hand-over (`switchOwned`), the adoption of an
   * external session (`adoptOwned`, `adoptKillOwned`) and the permission cards (`decideOwnedPermission`, `decideHcPermission`).
   */
  launchOwned?: FeedActions['launchOwned'];
  forkOwned?: FeedActions['forkOwned'];
  switchOwned?: FeedActions['switchOwned'];
  adoptOwned?: FeedActions['adoptOwned'];
  adoptKillOwned?: FeedActions['adoptKillOwned'];
  decideOwnedPermission?: FeedActions['decideOwnedPermission'];
  decideHcPermission?: FeedActions['decideHcPermission'];
  /** The runners of the on-demand reads (same rule): the log and its entries, the location of the call of a sub-agent, the folder pickers and the check of the typed folder. */
  readLog?: FeedActions['readLog'];
  readLogAfter?: FeedActions['readLogAfter'];
  readLogBefore?: FeedActions['readLogBefore'];
  readLogEntry?: FeedActions['readLogEntry'];
  readLogEntryResult?: FeedActions['readLogEntryResult'];
  readLogImage?: FeedActions['readLogImage'];
  locateCall?: FeedActions['locateCall'];
  readRules?: FeedActions['readRules'];
  readGrants?: FeedActions['readGrants'];
  readReplyStatus?: FeedActions['readReplyStatus'];
  readReplyStatusAll?: FeedActions['readReplyStatusAll'];
  readHcPermission?: FeedActions['readHcPermission'];
  readOwnedPermissions?: FeedActions['readOwnedPermissions'];
  readAdoptCheck?: FeedActions['readAdoptCheck'];
  /** The read of the "Resume a past session" dialog (GET /sessions/older). */
  readOlderSessions?: FeedActions['readOlderSessions'];
  readFolderRoots?: FeedActions['readFolderRoots'];
  readFolderRecent?: FeedActions['readFolderRecent'];
  listFolders?: FeedActions['listFolders'];
  checkFolder?: FeedActions['checkFolder'];
  searchFolders?: FeedActions['searchFolders'];
  /** The agents of the other machines (AGENT-87): the list read and the three clicks (reply, wake, ask for the set). */
  readRemotePeers?: FeedActions['readRemotePeers'];
  sendRemoteReply?: FeedActions['sendRemoteReply'];
  wakeRemotePeer?: FeedActions['wakeRemotePeer'];
  askRemoteSet?: FeedActions['askRemoteSet'];
}

/**
 * The Agents page body: a toggle between three ways to list the agents (Tree, Groups, Inbox; the URL parameter `mode`), a search box that works in every
 * mode, the agents in a left column and the selected one on the right (header, log, reply box). The selection is the URL parameter `session`, so a link or a
 * refresh keeps it. The rows come from the page (one request for the table page and the workspace).
 *
 * @registryCategory composite
 * @registryTags agents sessions master-detail
 */
export function AgentWorkspace({ sessions, userStateError, customGroups, hiddenDead, ownedError, ownedErrorText, unreadableText, guardrailsErrorText, ownedDownText, ownedStateErrorText, daemonStaleText, guardrails, grants, rules, backgroundTasks, models, owned, onRefresh, setDefaultTransport, interruptOwned, stopOwned, resumeOwned, forgetOwned, setOwnedPermissionMode, startDaemon, revokeBypass, addBypass, sendReply, setSessionTransport, sendBatchReply, addBatchBypass, removeBatchBypass, markSession, setSessionPin, setSessionSeen, moveToGroup, createGroup, updateGroup, deleteGroup, reorderGroups, launchOwned, forkOwned, switchOwned, adoptOwned, adoptKillOwned, decideOwnedPermission, decideHcPermission, readLog, readLogAfter, readLogBefore, readLogEntry, readLogEntryResult, readLogImage, locateCall, readRules, readGrants, readReplyStatus, readReplyStatusAll, readHcPermission, readOwnedPermissions, readAdoptCheck, readOlderSessions, readFolderRoots, readFolderRecent, listFolders, checkFolder, searchFolders, readRemotePeers, sendRemoteReply, wakeRemotePeer, askRemoteSet }: AgentWorkspaceProps) {
  // One object for the feed, as stable as the runners (a new one at every render would re-render every reader of the feed).
  const actions = useMemo(() => ({ setDefaultTransport, interruptOwned, stopOwned, resumeOwned, forgetOwned, setOwnedPermissionMode, startDaemon, revokeBypass, addBypass, sendReply, setSessionTransport, sendBatchReply, addBatchBypass, removeBatchBypass, markSession, setSessionPin, setSessionSeen, moveToGroup, createGroup, updateGroup, deleteGroup, reorderGroups, launchOwned, forkOwned, switchOwned, adoptOwned, adoptKillOwned, decideOwnedPermission, decideHcPermission, readLog, readLogAfter, readLogBefore, readLogEntry, readLogEntryResult, readLogImage, locateCall, readRules, readGrants, readReplyStatus, readReplyStatusAll, readHcPermission, readOwnedPermissions, readAdoptCheck, readOlderSessions, readFolderRoots, readFolderRecent, listFolders, checkFolder, searchFolders, readRemotePeers, sendRemoteReply, wakeRemotePeer, askRemoteSet }), [setDefaultTransport, interruptOwned, stopOwned, resumeOwned, forgetOwned, setOwnedPermissionMode, startDaemon, revokeBypass, addBypass, sendReply, setSessionTransport, sendBatchReply, addBatchBypass, removeBatchBypass, markSession, setSessionPin, setSessionSeen, moveToGroup, createGroup, updateGroup, deleteGroup, reorderGroups, launchOwned, forkOwned, switchOwned, adoptOwned, adoptKillOwned, decideOwnedPermission, decideHcPermission, readLog, readLogAfter, readLogBefore, readLogEntry, readLogEntryResult, readLogImage, locateCall, readRules, readGrants, readReplyStatus, readReplyStatusAll, readHcPermission, readOwnedPermissions, readAdoptCheck, readOlderSessions, readFolderRoots, readFolderRecent, listFolders, checkFolder, searchFolders, readRemotePeers, sendRemoteReply, wakeRemotePeer, askRemoteSet]);
  return (
      <Workspace sessions={sessions} userStateError={userStateError ?? ''} customGroups={customGroups} hiddenDead={hiddenDead ?? 0} ownedError={ownedError ?? null} ownedErrorText={ownedErrorText ?? ''} unreadableText={unreadableText ?? ''} guardrailsErrorText={guardrailsErrorText ?? ''} ownedDownText={ownedDownText ?? ''} ownedStateErrorText={ownedStateErrorText ?? ''} daemonStaleText={daemonStaleText ?? ''} guardrails={guardrails} grants={grants} rules={rules} backgroundTasks={backgroundTasks} models={models} owned={owned} onRefresh={onRefresh} pageActions={actions} />
  );
}
