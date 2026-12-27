// violations-suppress: ts/no-barrel-index public API of the reply side; src/index.ts re-exports from here
import { hcTransport } from './hc/hcTransport.js';
import { socketTransport } from './transports/socketTransport.js';
import type { ReplyTransport } from './transports/types.js';
export { NotImplementedError, OutcomeUnknownError, ReplyError, SAFE_ID, assertSafeId } from './errors.js';
export type { ReplyFs } from './store/fsTypes.js';
export { DEFAULT_PRIORITY, REPLY_PRIORITIES } from './transports/types.js';
export { DELIVERED_AS_TEXT } from './transports/types.js';
export type { DeliveredAs, ProbeCheck, ProbeContext, ProbeResult, ReplyMessage, ReplyPriority, ReplyTransport, SendResult, TransportKind } from './transports/types.js';
export { wireMsgId } from './message/messageIds.js';
export { DEFAULT_SEND_TIMEOUT_MS, HC_TRANSPORT_ID, buildSendArgs, childEnvironment, createHcTransport, hcTransport } from './hc/hcTransport.js';
export type { HcTransportOptions } from './hc/hcTransport.js';
export { DEFAULT_CONNECT_TIMEOUT_MS, DEFAULT_GRACE_MS, SOCKET_TRANSPORT_ID, buildSocketFrame, createSocketTransport, socketTransport, tokenFileName } from './transports/socketTransport.js';
export type { SocketTransportOptions } from './transports/socketTransport.js';
export { asyncRewakeTransport, herdrTransport, hotWaitTransport, queueModTransport } from './transports/hookTransports.js';
export { MAX_TEXT_CHARS, assertTextLength, composeMessageText, markerLineFor, originMarkerFor, shortMarkerFor } from './message/compose.js';
export { DEFAULT_REPLY_MARKER, REPLY_MARKER_MODES, parseReplyMarker, readReplyMarker, setReplyMarker } from './message/replyMarker.js';
export type { ReplyMarkerMode, ReplyMarkerSetting } from './message/replyMarker.js';
export type { ComposeInput } from './message/compose.js';
export { MAX_UPLOAD_BYTES, detectImageExt, saveUpload } from './store/uploads.js';
export type { ImageExt, SaveUploadInput, SavedUpload } from './store/uploads.js';
export { DEFAULT_MAX_AGE_MS, DEFAULT_MAX_BYTES, PURGE_CATEGORIES, purge } from './store/retention.js';
export type { PurgeCategory, PurgeCategoryResult, PurgeOptions, PurgeResult } from './store/retention.js';
export { appendAudit, auditDay, findSentInAudit, readAudit } from './store/audit.js';
export type { AuditReadOptions, AuditReadResult, AuditRecord } from './store/audit.js';
export { DEFAULT_REPLY_CONFIG, DEFAULT_TRANSPORT_ID, parseReplyConfig, readTransportsConfig, setDefaultTransport, setSessionTransport, writeTransportsConfig } from './message/config.js';
export type { RawReplyConfig, ReplyConfig, TransportsConfig } from './message/config.js';
export { deliveryState, normalizeReplyText } from './message/deliveryState.js';
export type { DeliveryContext, DeliveryRecord, DeliveryStateName, DeliveryStatus, ReplyTranscriptEntry } from './message/deliveryState.js';
export { DEFAULT_RATE_LIMIT, createReplyService } from './replyService.js';
export type { ReplyImage, ReplyService, ReplyServiceDeps, SendRequest, SessionTransportStatus, TransportStatusEntry } from './replyService.js';
/** The transports that are really implemented (the others are stubs that refuse to send): what the module and the CLI offer. */
export const implementedTransports: readonly ReplyTransport[] = [socketTransport, hcTransport];

// The duration parser lives one level up (shared with the CLI); re-exported so that the reply side is self-contained.
export { DurationError, parseDuration } from '../util/duration.js';

export { ALLOW_KEYS, AUDIT_COMMAND_CHARS, DENY_KEYS, HC_APPROVAL_DECISIONS, assertAnswerable, buildKeysArgs, createHcApproval, parsePermissionDialog } from './hc/HcApproval.js';
export type { HcApproval, HcApprovalAuditRecord, HcApprovalDecision, HcApprovalOptions, HcDecisionResult, HcPrompt, HcPromptOption, HcPromptState, ParsedDialog } from './hc/HcApproval.js';
