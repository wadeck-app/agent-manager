// violations-suppress: ts/no-barrel-index public API of the cross-machine side (package.json exports ./remote)
export { LIST_COMMAND, MANIFEST_NAME, MANIFEST_TTL, MANIFEST_WHY, PayloadError, REMOTE_PROGRAM, SESSIONS_LIST_SCHEMA, VERSION_COMMAND, buildManifest, manifestCommandLine, originLabel, parseReplyPayload, parseSessionsList, replyCommand, toRemoteRow } from './protocol.js';
export type { ManifestEntry, RemoteManifest, RemoteReplyPayload, RemoteSessionRow, SessionsListPayload } from './protocol.js';
export { RemoteError } from './remoteTransport.js';
export type { AskForSetResult, RemoteErrorCode, RemoteReplyRequest, RemoteTransport } from './remoteTransport.js';
export { LIST_TIMEOUT_MS, MACHINE_ENV, MACHINE_MISSING_FIX, REPLY_TEXT_MAX_BYTES, REPLY_TIMEOUT_MS, askForSetArgv, createMachineRunTransport, createMachineRunner, listArgv, prepareStdinText, replyArgv, resolveMachineCommand, wakeArgv } from './machineRun.js';
export type { MachineCommand, MachineRun, MachineRunOptions, MachineRunner } from './machineRun.js';
export { MIN_PEER_INTERVAL_MS, createPeerCache } from './peerCache.js';
export type { PeerCache, PeerCacheOptions, PeerFailure, PeerSnapshot } from './peerCache.js';
export { REMOTE_PEERS_EXAMPLE, REMOTE_PEERS_FILE, readRemotePeers } from './peers.js';
export type { RemotePeersSetting } from './peers.js';
