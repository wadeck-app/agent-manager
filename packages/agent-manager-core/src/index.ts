// violations-suppress: ts/no-barrel-index package entry point (package.json main/types): its exports are the package's public API consumed by app-module-agent-manager
// Public barrel for @wadeck-app/agent-manager-core. The reply and transcript APIs are subpath exports (package.json exports): @wadeck-app/agent-manager-core/reply and /transcript.
export { getErrorMessage } from './util/errors.js';
export { isPidAlive } from './process/pidAlive.js';
export { lastDirectory } from './util/folder.js';
export { readSessionRegistry, sortByStatusUpdatedDesc } from './registry/readSessionRegistry.js';
export type { ReadOptions } from './registry/readSessionRegistry.js';
export { applyIdentity, createProcessInspector, isClaudeProcessName, judgeIdentity, proveKillTarget, terminateProcess } from './process/processIdentity.js';
export type { CommandRunner, IdentityVerdict, KillProof, ProcessFacts, ProcessInspector } from './process/processIdentity.js';
export { SESSIONS_DIR_ENV, resolveSessionsDir } from './registry/sessionsDir.js';
export type { LivenessCheck, RegistryError, RegistryErrorCode, RegistryResult, Session, StatusGroup, UnreadableFile } from './registry/session.js';
export { DurationError, parseDuration } from './util/duration.js';
export { CONFIG_DIR_ENV, defaultConfigDir } from './config/configDir.js';
export { CLI_BUNDLE_FILE, CLI_BUNDLE_NAME, CliBundleError, cliBundlePath, readCliBundle, writeCliBundle } from './install/cliBundle.js';
export type { CliBundleRecord } from './install/cliBundle.js';
export { RESTART_ADVICE, daemonStaleness, isDevVersion, staleSentence } from './install/daemonVersion.js';
export type { DaemonStaleness } from './install/daemonVersion.js';
