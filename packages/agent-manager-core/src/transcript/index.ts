// violations-suppress: ts/no-barrel-index public API of the transcript reader: the lead wires it into the package exports (src/index.ts)
// Public API of the transcript reader of @wadeck-app/agent-manager-core.
export { PROJECTS_DIR_ENV, projectSlug, resolveProjectsDir, transcriptPath } from './read/transcriptPath.js';
export type { TranscriptPathError, TranscriptPathResult } from './read/transcriptPath.js';
export { TranscriptTailer } from './read/tailer.js';
export type { TailerOptions } from './read/tailer.js';
export { MAX_RANGE_BYTES, pageBackwards, readRange, readTail } from './read/windows.js';
export type { WindowOptions } from './read/windows.js';
export { createTailerState, DEFAULT_MAX_BYTES, DEFAULT_MAX_LINE_BYTES } from './read/lines.js';
export { mergeToolCallEntries } from './entries/merge.js';
export { resultParts, SKIPPED_LINE_TYPES, summarizeToolInput } from './entries/normalize.js';
export { agentCallOwners, buildAgentTree, linkSubagents, listSubagents, SubagentTailer } from './read/subagents.js';
export type { ListSubagentsResult, SubagentFileProblem } from './read/subagents.js';
export { ActivityAccumulator, summarizeActivity, toolSummary } from './facts/activity.js';
export { scanInFlight } from './facts/inFlight.js';
export type { InFlightFacts, OpenCall, ScanWindow } from './facts/inFlight.js';
export { classifyReadiness, isSubagentRunning, RUNNING_FRESH_MS, SETTLE_MS } from './facts/readiness.js';
export type { AdoptReadiness, ReadinessInput, ReadinessState, SubagentActivity } from './facts/readiness.js';
export { IN_FLIGHT_MAX_BYTES, IN_FLIGHT_WINDOW_BYTES, readInFlight, readSubagentActivity } from './facts/readInFlight.js';
export type { InFlightRead, ReadInFlightOptions, SubagentActivityRead } from './facts/readInFlight.js';
export { stripAnsi } from './entries/text.js';
export { classifyHarnessText } from './entries/harness.js';
export { parseWebReply, stripPeerWrapper } from './entries/webReply.js';
export { LIMITS } from './entries/types.js';
export { detectModelProvider, modelProviderReport, olderVersionChoices, readObservedModelIds } from './models/modelProvider.js';
export type { ModelProviderKind, ModelProviderOptions, ModelProviderReport, ProviderDetection, ProviderSignals } from './models/modelProvider.js';
export { AUTO_COMPACT_BUFFER, compactAtOf, contextWindowOf, describeModel, describeModelName, launchModelChoices, MODEL_TABLE, modelFamilyOf, parseModelId, resumeModelArg, sameModel } from './models/models.js';
export type { ContextWindow, LaunchModelChoice, ModelRow, ParsedModelId, WindowSource } from './models/models.js';
export { createModelTrackerState, insertModelChanges } from './models/modelChanges.js';
export type { ModelTrackerState } from './models/modelChanges.js';
export { MAX_PREVIOUS_MODELS, ModelUsageAccumulator, rollupModelUsage } from './models/modelUsage.js';
export type { CostRollup, LastUsage, ModelUsageRollup, UnpricedModel } from './models/modelUsage.js';
export { costOf, PRICE_TABLE, PRICE_TABLE_AS_OF, priceOf, US_GEO_MULTIPLIER, WEB_SEARCH_USD } from './models/prices.js';
export type { CostResult, ModelPrice, PricedUsage, Rates } from './models/prices.js';
export type {
  ActivitySummary,
  AssistantTextEntry,
  Entry,
  EntryBase,
  EntryKind,
  ForkRefEntry,
  HarnessInfo,
  HookEntry,
  HookOutcome,
  ToolMeta,
  WebReplyInfo,
  ImageRef,
  ModelChangeEntry,
  ModelInfoEntry,
  ModelRef,
  NoticeKind,
  OversizeEntry,
  PromptSource,
  QueueOperationEntry,
  ReadError,
  ReadErrorCode,
  ReadNewResult,
  ReadOptions,
  SubagentInfo,
  SubagentNode,
  SystemNoticeEntry,
  TailerCounts,
  TailerState,
  ThinkingEntry,
  ToolCallEntry,
  ToolCallStatus,
  UnknownEntry,
  UnparsableEntry,
  UsageEntry,
  UserPromptEntry,
  CompactSummaryEntry,
  WindowResult,
} from './entries/types.js';
export { readResumeFacts, RESUME_HEAD_BYTES, RESUME_TAIL_BYTES } from './facts/resumeFacts.js';
export type { ResumeFacts, ResumeFactsRead } from './facts/resumeFacts.js';
export { OLDER_HEAD_BYTES, OLDER_MESSAGE_CHARS, OLDER_TAIL_BYTES, summarizeOlder } from './facts/olderSummary.js';
export type { OlderSummary, OlderSummaryInput } from './facts/olderSummary.js';
