// violations-suppress: ts/no-barrel-index public API of the launch side; subpath export ./launch of the package
export { LaunchError } from './errors.js';
export { DEFAULT_MAX_LINE_CHARS, NdjsonFramer } from './streamjson/ndjsonFramer.js';
export type { Frame } from './streamjson/ndjsonFramer.js';
export { assertResumeSessionAt, buildStreamJsonArgs } from './streamjson/streamJsonArgs.js';
export type { StreamJsonArgsOptions } from './streamjson/streamJsonArgs.js';
export { DEFAULT_CLAUDE_COMMAND, DEFAULT_CLOSE_TIMEOUT_MS, DEFAULT_CONTROL_TIMEOUT_MS, DEFAULT_STDERR_TAIL_CHARS, StreamJsonSession } from './streamjson/StreamJsonSession.js';
export type { StreamJsonSessionOptions } from './streamjson/StreamJsonSession.js';
export { DEFAULT_POLL_INTERVAL_MS, DEFAULT_REGISTRY_TIMEOUT_MS, DEFAULT_RUN_TIMEOUT_MS, HcLauncher, buildRunArgs, buildToolRunArgs } from './external/HcLauncher.js';
export type { HcLaunchRequest, HcLaunchResult, HcLauncherOptions, HcToolLaunchRequest, HcToolLaunchResult } from './external/HcLauncher.js';
export { LAUNCH_TOOLS, assertToolArgv, buildToolCommand, parseTool, toolName, toolPermissionModes } from './tools/toolArgs.js';
export type { LaunchTool, OtherTool, ToolCommand, ToolLaunchOptions } from './tools/toolArgs.js';
export { defaultCodexSessionsRoot, defaultOpenCodeDbPath, findCodexSessions, findOpenCodeSessions, normalizeFolder, pickLinkedSession } from './tools/toolSessionStores.js';
export type { CodexQuery, OpenCodeQuery, StoreQuery, ToolSessionFacts } from './tools/toolSessionStores.js';
export { HcControl, buildKeysArgs, promptDraft } from './external/HcControl.js';
export type { HcControlLike, HcControlOptions, HcTerminalInfo, HcTerminalSearch } from './external/HcControl.js';
export { BgLauncher, DEFAULT_BG_POLL_INTERVAL_MS, assertBgId, buildBgArgs, parseAgentsJson, parseAgentsReport, parseBackgroundedId } from './external/BgLauncher.js';
export type { AgentsReport, BgAgent, BgCommandOptions, BgLaunchRequest, BgLaunchResult, BgLauncherOptions } from './external/BgLauncher.js';
export type {
  DeliveryOutcome,
  ExitCause,
  ExitInfo,
  ImageInput,
  InterruptReceipt,
  LifecycleState,
  PendingPermission,
  SentMessage,
  SessionEvent,
  SessionState,
  ToolUse,
} from './streamjson/types.js';
export { DEFAULT_VERSION_TIMEOUT_MS, readClaudeVersion } from './host/claudeVersion.js';
export type { ClaudeVersionOptions } from './host/claudeVersion.js';
export { DEFAULT_EVENT_CAPACITY, EventLog } from './host/EventLog.js';
export type { ReplayResult } from './host/EventLog.js';
export { appendHostAudit, hostAuditFile } from './host/hostAudit.js';
export type { HostAuditAction, HostAuditRecord } from './host/hostAudit.js';
export { describeLeftover, findLeftovers } from './host/leftovers.js';
export type { Leftover } from './host/leftovers.js';
export { DEFAULT_BG_OBSERVE_INTERVAL_MS, DEFAULT_TOOL_POLL_INTERVAL_MS, DEFAULT_MAX_LIVE_SESSIONS, DEFAULT_MAX_RECORDS, DEFAULT_SWITCH_POLL_MS, DEFAULT_SWITCH_STOP_TIMEOUT_MS, SessionHost, bgOwnedState } from './host/SessionHost.js';
export type { BgLauncherLike, HcLauncherLike, HostStatus, AdoptCheck, AdoptResult, InitResult, SessionHostOptions, ShutdownResult, SwitchResult } from './host/SessionHost.js';
export { checkFolderTrust } from './host/trust.js';
export type { FolderTrust } from './host/trust.js';
export { STATE_FILE_NAME, STATE_FILE_VERSION, ownedStatePath, readOwnedState, writeOwnedState } from './host/stateFile.js';
export { HOST_KINDS, MAX_MESSAGES_PER_SESSION, MAX_RESULT_TEXT_CHARS, MAX_STDERR_TAIL_CHARS, MAX_SWITCH_HISTORY } from './host/types.js';
export type {
  ExitBy,
  HostEvent,
  HostEventType,
  HostKind,
  LastResult,
  MessageStatus,
  OwnedExit,
  OwnedSessionRecord,
  OwnedSessionView,
  OwnedState,
  PermissionSummary,
  PersistedStatus,
  SwitchFailure,
  SwitchRecord,
  ToolLinkError,
} from './host/types.js';
export {
  DEFAULT_DENY_MESSAGE,
  MAX_CWD_CHARS,
  MAX_DENY_MESSAGE_CHARS,
  MAX_IMAGES,
  MAX_NAME_CHARS,
  MAX_QUOTE_CHARS,
  assertWorkingDirectory,
  parseDecisionBody,
  parseLaunchBody,
  parsePermissionModeBody,
  parseSendBody,
  parseSwitchBody,
  parseAdoptBody,
  parseAdoptKillBody,
} from './host/validation.js';
export type { AdoptKillRequest, AdoptRequest, DecisionRequest, LaunchRequest, SendRequest, SwitchRequest } from './host/validation.js';
