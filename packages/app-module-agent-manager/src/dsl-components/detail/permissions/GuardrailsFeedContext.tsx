import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { ActionNotWiredError } from '@/dsl-components/data/http.js';
import type { GroupColor, GroupSort, OwnedAdoptKillRequest, OwnedAdoptRequest, OwnedDecisionRequest, OwnedForkRequest, OwnedLaunchRequest, OwnedSwitchRequest } from '@/dsl-components/shared.js';
import type { BackgroundTasksOk, GuardrailsOverviewDto, ModelsOk, OwnedListOk, ReplyRequest, SessionGrantsDto, SessionRulesDto } from '../deps.js';

/** What the page source `guardrails` (GET /guardrails/overview, polled by the view) says, read by the Permissions feed of the detail pane. */
export interface GuardrailsFeed {
  /** The last good answer, kept while a refresh fails. Undefined until the first good answer. */
  overview: GuardrailsOverviewDto | undefined;
  /** Why the last answer failed ("message. hint"), empty when it worked. */
  error: string;
  /** No answer yet (the first poll is running). */
  loading: boolean;
  /** The page source `grants` (CLI bypasses of the selected session): undefined while loading or when no session is selected (the runtime skips the source). */
  grants: GrantsSourceValue | undefined;
  /** The page source `rules` (categories of the plugin for the folder of the selected session): undefined while loading or when no session is selected. */
  rules: RulesSourceValue | undefined;
  /** The page source `backgroundTasks` (background calls of the selected session not seen finished): undefined while loading or when no session is selected. */
  backgroundTasks: BackgroundTasksSourceValue | undefined;
  /** The page source `models` (GET /models: the older model versions valid for the provider of the daemon): undefined while loading. Read at mount of the page and when asked. */
  models: ModelsSourceValue | undefined;
  /** The page source `owned` (GET /owned: the daemon's record of every owned session): undefined while loading. Read at mount of the page and when asked. */
  owned: OwnedSourceValue | undefined;
  /** True while the selected session is still the one the page was opened on (the address named it at the first render, nothing was selected since): every answer of the page sources was requested after that selection, so none is stale for it. */
  selectionUntouched: boolean;
  /** Re-runs a page source now (the poll keeps its own rhythm; `grants`, `rules`, `backgroundTasks`, `models` and `owned` only run at mount, on a session change (the first three) and here). */
  refresh: (source: FeedSource) => void;
  /** The writes the page sends through the shell fetcher (its `$actions`, wired as props of the workspace). */
  actions: FeedActions;
}

/**
 * The runner of a page `$actions` handler (`$ctx.<name>`): resolves with the response, rejects with an Error whose message is the text for the user, resolves with
 * `undefined` when it sent nothing (a call of the same action was still running, or the user declined its confirmation). The payload fields fill the `{placeholders}`
 * of the action URL; the page action declares `omitUrlParamsFromBody`, so they are not repeated in the body.
 */
export type ActionRunner<Body = void> = (body: Body) => Promise<unknown>;

/** The page's `$actions.setDefaultTransport` runner (`$ctx.setDefaultTransport`). */
export type SetDefaultTransport = ActionRunner<{ transportId: string }>;

/** The page `$actions` the components below call; each rejects with an explicit "not wired" Error when the page did not pass its runner. */
export interface FeedActions {
  setDefaultTransport: SetDefaultTransport;
  /** POST /owned/{id}/interrupt, /stop, /forget: `id` is the session id (path only). */
  interruptOwned: ActionRunner<{ id: string }>;
  stopOwned: ActionRunner<{ id: string }>;
  forgetOwned: ActionRunner<{ id: string }>;
  /** POST /owned/{id}/resume: `acknowledgeLeftover` only after the user accepted that an old claude process may still run. */
  resumeOwned: ActionRunner<{ id: string; acknowledgeLeftover?: true }>;
  /** POST /owned/{id}/permission-mode. */
  setOwnedPermissionMode: ActionRunner<{ id: string; mode: string }>;
  /** POST /daemon/start (no payload). */
  startDaemon: ActionRunner<void>;
  /** POST /guardrails/grants/{id}/revoke (PIN): `id` is the bypass id. */
  revokeBypass: ActionRunner<{ id: string; sessionId: string }>;
  /** POST /guardrails/sessions/{sessionId}/grants (PIN). */
  addBypass: ActionRunner<{ sessionId: string; categories: string[]; mode: string; rationale: string }>;
  /** POST /sessions/{sessionId}/reply (PIN): the body of the reply (`messageId` makes a retry safe) next to the session id. */
  sendReply: ActionRunner<{ sessionId: string } & ReplyRequest>;
  /** PUT /sessions/{sessionId}/reply/transport: `transportId` null follows the default again. */
  setSessionTransport: ActionRunner<{ sessionId: string; transportId: string | null }>;
  /** POST /sessions/batch/reply (PIN): `requestId` makes a retry of the same send safe. */
  sendBatchReply: ActionRunner<{ ids: string[]; text: string; requestId: string }>;
  /** POST /guardrails/batch/grants (PIN): `requestId` makes a retry safe. */
  addBatchBypass: ActionRunner<{ requestId: string; categories: string[]; mode: string; rationale: string; sessions: string[] }>;
  /** POST /guardrails/batch/revoke (PIN): `requestId` makes a retry safe. */
  removeBatchBypass: ActionRunner<{ requestId: string; items: { sessionId: string; grantId: string }[] }>;
  /** POST /sessions/{sessionId}/marks: the flag and/or the unread mark. */
  markSession: ActionRunner<{ sessionId: string; flag?: boolean; unread?: boolean }>;
  /** POST /sessions/{sessionId}/pin. */
  setSessionPin: ActionRunner<{ sessionId: string; pinned: boolean }>;
  /** POST /sessions/{sessionId}/seen (no other field). */
  setSessionSeen: ActionRunner<{ sessionId: string }>;
  /** POST /sessions/{sessionId}/group: `groupId` null takes the session out of its group; `beforeSessionId` places it before that member. */
  moveToGroup: ActionRunner<{ sessionId: string; groupId: string | null; beforeSessionId?: string | null }>;
  /** POST /groups. */
  createGroup: ActionRunner<{ name: string; color?: GroupColor }>;
  /** POST /groups/{id}: `id` is the group, the other fields are the change. */
  updateGroup: ActionRunner<{ id: string; name?: string; color?: GroupColor | null; collapsed?: boolean; sort?: GroupSort; bodyColor?: GroupColor | null }>;
  /** POST /groups/{id}/delete. */
  deleteGroup: ActionRunner<{ id: string }>;
  /** POST /groups/order. */
  reorderGroups: ActionRunner<{ ids: string[] }>;
  /** POST /owned/launch (PIN): the body of the launch. */
  launchOwned: ActionRunner<OwnedLaunchRequest>;
  /** POST /owned/fork (PIN): the body of a fork or of a thread (`atMessageId`, `atMessageQuote`). */
  forkOwned: ActionRunner<OwnedForkRequest>;
  /** POST /owned/{id}/switch (PIN): `id` is the session id. */
  switchOwned: ActionRunner<{ id: string } & OwnedSwitchRequest>;
  /** POST /owned/{id}/adopt (PIN): `id` is the session id. */
  adoptOwned: ActionRunner<{ id: string } & OwnedAdoptRequest>;
  /** POST /owned/{id}/adopt-kill (PIN): `id` is the session id. */
  adoptKillOwned: ActionRunner<{ id: string } & OwnedAdoptKillRequest>;
  /** POST /owned/{id}/permissions/{requestId} (PIN): the decision on a request of a Web session. */
  decideOwnedPermission: ActionRunner<{ id: string; requestId: string } & OwnedDecisionRequest>;
  /** POST /sessions/{sessionId}/hc-permission (PIN): the decision on the dialog of a session in a herdr-core terminal (`promptId` is the dialog that was displayed). */
  decideHcPermission: ActionRunner<{ sessionId: string; decision: 'allow' | 'deny'; promptId: string }>;
  /** GET /sessions/{sessionId}/log?limit=: the newest entries. `readLogAfter` (`after` = the cursor) and `readLogBefore` (`before` = the cursor of the older entries) are the same read with that one more query value. */
  readLog: ActionRunner<{ sessionId: string; limit: number }>;
  readLogAfter: ActionRunner<{ sessionId: string; limit: number; after: string }>;
  readLogBefore: ActionRunner<{ sessionId: string; limit: number; before: string }>;
  /** GET /sessions/{sessionId}/log/entry?key=&offset=: the whole entry; `readLogEntryResult` adds `resultOffset` (the line of the result of a tool call). */
  readLogEntry: ActionRunner<{ sessionId: string; key: string; offset: number }>;
  readLogEntryResult: ActionRunner<{ sessionId: string; key: string; offset: number; resultOffset: number }>;
  /** GET /sessions/{sessionId}/log/image?offset=&index=: one image of a user message, from the inline data of its transcript line (T-36). */
  readLogImage: ActionRunner<{ sessionId: string; offset: number; index: number }>;
  /** GET /sessions/{sessionId}/log/locate?toolUseId=: where the call that started a sub-agent is. */
  locateCall: ActionRunner<{ sessionId: string; toolUseId: string }>;
  /** GET /guardrails/sessions/{sessionId}/rules and /grants: the batch dialogs read sessions other than the selected one. */
  readRules: ActionRunner<{ sessionId: string }>;
  readGrants: ActionRunner<{ sessionId: string }>;
  /** GET /sessions/{sessionId}/reply/status: whether the session can receive a message. */
  readReplyStatus: ActionRunner<{ sessionId: string }>;
  /** GET /sessions/{sessionId}/reply/status?probe=all: the same, every transport probed (the transport menu is open). */
  readReplyStatusAll: ActionRunner<{ sessionId: string }>;
  /** GET /sessions/{sessionId}/hc-permission: the dialog a session waits on in a herdr-core terminal. */
  readHcPermission: ActionRunner<{ sessionId: string }>;
  /** GET /owned/{sessionId}/permissions: the permission requests of a Web session. */
  readOwnedPermissions: ActionRunner<{ sessionId: string }>;
  /** GET /owned/{sessionId}/adopt-check: what the daemon finds about an external session before an adoption. */
  readAdoptCheck: ActionRunner<{ sessionId: string }>;
  /** GET /sessions/older?days=: the past sessions of the Claude Code projects folder that can be resumed (read only, no PIN). */
  readOlderSessions: ActionRunner<{ days: number }>;
  /** GET /folders/roots and /folders/recent (no payload). */
  readFolderRoots: ActionRunner<void>;
  readFolderRecent: ActionRunner<void>;
  /** GET /folders/list?path=, /folders/check?path= and /folders/search?q=. */
  listFolders: ActionRunner<{ path: string }>;
  checkFolder: ActionRunner<{ path: string }>;
  searchFolders: ActionRunner<{ q: string }>;
  /** GET /remote/peers (starts the refresh of the peers, never waits for them). */
  readRemotePeers: ActionRunner<void>;
  /** POST /remote/{peer}/sessions/{sessionId}/reply (PIN): `messageId` makes a retry safe. */
  sendRemoteReply: ActionRunner<{ peer: string; sessionId: string; text: string; messageId: string }>;
  /** POST /remote/{peer}/wake: a click only. */
  wakeRemotePeer: ActionRunner<{ peer: string }>;
  /** POST /remote/{peer}/ask-for-set (PIN): a click only. */
  askRemoteSet: ActionRunner<{ peer: string }>;
}

/** The runners a page passes (the ones it does not run are absent, and calling one rejects with how to wire it). */
export type PageActions = Partial<FeedActions>;

/** The page sources the feed can re-run. */
export type FeedSource = 'guardrails' | 'grants' | 'rules' | 'backgroundTasks' | 'models' | 'owned';

const Context = createContext<GuardrailsFeed | null>(null);

/** The prop of the page source: the answer, `{ ok: false, errorText }` when the route answered an error as data, undefined while loading. */
export type GuardrailsSourceValue = GuardrailsOverviewDto | { ok: false; errorText: string };

/** The prop of the page source `grants`: the answer for ONE session, or the route's failure served as data (`inlineErrors`: no session id, only `errorText`). */
export type GrantsSourceValue = SessionGrantsDto | { ok: false; errorText: string };

/** The prop of the page source `rules`: the answer for ONE session, or the route's failure served as data (`inlineErrors`: no session id, only `errorText`). */
export type RulesSourceValue = SessionRulesDto | { ok: false; errorText: string };

/** The prop of the page source `backgroundTasks`: the answer for ONE session (`sessionId` when ok), or the route's failure served as data (only `errorText`, plus the nested `error` of the route). */
export type BackgroundTasksSourceValue = BackgroundTasksOk | { ok: false; errorText: string };

/** The prop of the page source `models`: the answer, or the route's failure served as data (`inlineErrors`: only `errorText`, plus the nested `error` of the route). */
export type ModelsSourceValue = ModelsOk | { ok: false; errorText: string; error?: { code?: string } };

/** The prop of the page source `owned`: the answer, or the route's failure served as data (`errorText`, whether the route or the daemon failed). */
export type OwnedSourceValue = OwnedListOk | { ok: false; errorText: string };

interface ProviderProps {
  guardrails: GuardrailsSourceValue | undefined;
  grants: GrantsSourceValue | undefined;
  rules: RulesSourceValue | undefined;
  backgroundTasks: BackgroundTasksSourceValue | undefined;
  models: ModelsSourceValue | undefined;
  owned: OwnedSourceValue | undefined;
  onRefresh: ((source?: string) => Promise<void>) | undefined;
  actions?: PageActions | undefined;
  /** See `GuardrailsFeed.selectionUntouched`; absent: false (every answer on hand predates the selection). */
  selectionUntouched?: boolean;
  children: ReactNode;
}

function notWired(action: string): () => Promise<never> {
  return () => Promise.reject(new ActionNotWiredError(`This page does not run $actions.${action}: declare it under $actions and pass \`${action}: $ctx.${action}\` to agent-manager:AgentWorkspace (see sessions-page.yaml).`));
}

const NOT_WIRED: FeedActions = {
  setDefaultTransport: notWired('setDefaultTransport'),
  interruptOwned: notWired('interruptOwned'),
  stopOwned: notWired('stopOwned'),
  forgetOwned: notWired('forgetOwned'),
  resumeOwned: notWired('resumeOwned'),
  setOwnedPermissionMode: notWired('setOwnedPermissionMode'),
  startDaemon: notWired('startDaemon'),
  revokeBypass: notWired('revokeBypass'),
  addBypass: notWired('addBypass'),
  sendReply: notWired('sendReply'),
  setSessionTransport: notWired('setSessionTransport'),
  sendBatchReply: notWired('sendBatchReply'),
  addBatchBypass: notWired('addBatchBypass'),
  removeBatchBypass: notWired('removeBatchBypass'),
  markSession: notWired('markSession'),
  setSessionPin: notWired('setSessionPin'),
  setSessionSeen: notWired('setSessionSeen'),
  moveToGroup: notWired('moveToGroup'),
  createGroup: notWired('createGroup'),
  updateGroup: notWired('updateGroup'),
  deleteGroup: notWired('deleteGroup'),
  reorderGroups: notWired('reorderGroups'),
  launchOwned: notWired('launchOwned'),
  forkOwned: notWired('forkOwned'),
  switchOwned: notWired('switchOwned'),
  adoptOwned: notWired('adoptOwned'),
  adoptKillOwned: notWired('adoptKillOwned'),
  decideOwnedPermission: notWired('decideOwnedPermission'),
  decideHcPermission: notWired('decideHcPermission'),
  readLog: notWired('readLog'),
  readLogAfter: notWired('readLogAfter'),
  readLogBefore: notWired('readLogBefore'),
  readLogEntry: notWired('readLogEntry'),
  readLogEntryResult: notWired('readLogEntryResult'),
  readLogImage: notWired('readLogImage'),
  locateCall: notWired('locateCall'),
  readRules: notWired('readRules'),
  readGrants: notWired('readGrants'),
  readReplyStatus: notWired('readReplyStatus'),
  readReplyStatusAll: notWired('readReplyStatusAll'),
  readHcPermission: notWired('readHcPermission'),
  readOwnedPermissions: notWired('readOwnedPermissions'),
  readAdoptCheck: notWired('readAdoptCheck'),
  readOlderSessions: notWired('readOlderSessions'),
  readFolderRoots: notWired('readFolderRoots'),
  readFolderRecent: notWired('readFolderRecent'),
  listFolders: notWired('listFolders'),
  checkFolder: notWired('checkFolder'),
  searchFolders: notWired('searchFolders'),
  readRemotePeers: notWired('readRemotePeers'),
  sendRemoteReply: notWired('sendRemoteReply'),
  wakeRemotePeer: notWired('wakeRemotePeer'),
  askRemoteSet: notWired('askRemoteSet'),
};

/** The runners the page passed over the "not wired" ones: an action the page did not pass stays "not wired" (a key present with undefined must not hide it). */
export function wireActions(pageActions: PageActions | undefined): FeedActions {
  const wired: FeedActions = { ...NOT_WIRED };
  for (const key of Object.keys(NOT_WIRED) as (keyof FeedActions)[]) {
    const runner = pageActions?.[key];
    if (runner !== undefined) {
      Object.assign(wired, { [key]: runner });
    }
  }
  return wired;
}

/**
 * The page `$actions` the components call. Unlike `useGuardrailsFeed` it does not throw without a provider (a composer rendered alone): calling an action that was not
 * passed rejects with an Error that says how to wire it, so nothing is silently skipped.
 */
export function useFeedActions(): FeedActions {
  return useContext(Context)?.actions ?? NOT_WIRED;
}

/** Feeds the detail pane from the `guardrails` source of the page: the view owns the request and the poll, nothing below fetches the overview. */
export function GuardrailsFeedProvider({ guardrails, grants, rules, backgroundTasks, models, owned, onRefresh, actions: pageActions, selectionUntouched = false, children }: ProviderProps) {
  // The last good answer stays visible while a later one fails (the badge must not blink to "nothing").
  const [lastGood, setLastGood] = useState<GuardrailsOverviewDto | undefined>(undefined);
  if (guardrails !== undefined && guardrails.ok && guardrails !== lastGood) {
    setLastGood(guardrails);
  }
  const error = guardrails !== undefined && !guardrails.ok ? guardrails.errorText : '';
  const loading = guardrails === undefined;
  const refresh = useCallback((source: FeedSource) => {
    void onRefresh?.(source);
  }, [onRefresh]);
  const actions = useMemo<FeedActions>(() => wireActions(pageActions), [pageActions]);
  const value = useMemo(() => ({ overview: lastGood, error, loading, grants, rules, backgroundTasks, models, owned, selectionUntouched, refresh, actions }), [lastGood, error, loading, grants, rules, backgroundTasks, models, owned, selectionUntouched, refresh, actions]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** The feed of the page source; throws without a provider (a silent default would show "no bypass" for a page that never loaded them). */
export function useGuardrailsFeed(): GuardrailsFeed {
  const value = useContext(Context);
  if (value === null) {
    throw new Error('No GuardrailsFeedProvider above this component: the Permissions feed reads the page sources `guardrails`, `grants`, `rules`, `backgroundTasks`, `models` and `owned`. Mount it in the Workspace (props guardrails/grants/rules/backgroundTasks/models/owned/onRefresh of agent-manager:AgentWorkspace) or, in a test, wrap with it.');
  }
  return value;
}
