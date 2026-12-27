# transcript

Reader of Claude Code transcripts (`~/.claude/projects/<slug>/<sessionId>.jsonl`): incremental tailing into a normalised model, plus the facts derived from it. Subpath exports `./transcript` and `./models`.

- `index.ts` - public API of the subpath export.
- `types.ts` - normalised model (`Entry`, `LIMITS`).
- `transcriptPath.ts` - transcript location (`PROJECTS_DIR_ENV`, `projectSlug`, `resolveProjectsDir`, `transcriptPath`).
- `tailer.ts` - `TranscriptTailer`: incremental reader by byte offset, all state in the returned `TailerState`.
- `lines.ts` - tailer state and line limits (`createTailerState`, `cloneState`, `skippableType`).
- `windows.ts` - byte-window reads (`readTail`, `pageBackwards`, `readRange`).
- `normalize.ts` - turns lines into entries (`createSink`, skipped line types, `summarizeToolInput`).
- `merge.ts` - merges the entries of one tool call split across windows (`mergeToolCallEntries`, `applyOrphanResult`).
- `text.ts` - `stripAnsi`, `truncateText`.
- `harness.ts` - classifies the tags Claude Code writes into user entries (`classifyHarnessText`).
- `toolMeta.ts` - per-tool-call meta (`countLines`, `trimmedChurn`), strict readers.
- `activity.ts` - `ActivityAccumulator`: activity summary folded entry by entry.
- `inFlight.ts` - what is in flight in the tail (calls without result, background tasks), for adopt readiness.
- `readInFlight.ts` - `readInFlight`: reads the tail window and returns the in-flight facts.
- `readiness.ts` - adopt readiness: can the host of a session change now (`classifyReadiness`, `AdoptReadiness`).
- `resumeFacts.ts` - folder, model and permission mode an external-session resume needs.
- `hasEntry.ts` - `transcriptHasUuid`: streams the file to find an entry uuid.
- `subagents.ts` - `listSubagents` of a session.
- `webReply.ts` - recognises web replies and peer wrappers in user text (`parseWebReply`, `stripPeerWrapper`).
- `models.ts` - model id table, spellings and context windows (`MODEL_TABLE`, `parseModelId`, `contextWindowOf`).
- `modelUsage.ts` - `ModelUsageAccumulator`: current and previous models.
- `modelChanges.ts` - inserts model-change entries (`insertModelChanges`, tracker state).
- `modelProvider.ts` - provider detection from signals (`detectModelProvider`, `olderVersionChoices`).
- `prices.ts` - price table and estimated cost of one assistant message.
- `olderSummary.ts` - summary of an older session from its head and tail bytes.
- `testFixtures.ts` - test-only builders of transcript lines (excluded from the build).
- `*.test.ts` - tests, named after the file they cover (`compactSummary.test.ts` covers the tailer and activity together).
