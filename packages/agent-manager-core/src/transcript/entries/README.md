# entries

The normalised model of transcript lines and what turns raw lines into it.

- `types.ts` - normalised model (`Entry`, `LIMITS`).
- `normalize.ts` - turns lines into entries (`createSink`, skipped line types, `summarizeToolInput`).
- `merge.ts` - merges the entries of one tool call split across windows (`mergeToolCallEntries`, `applyOrphanResult`).
- `text.ts` - `stripAnsi`, `truncateText`.
- `harness.ts` - classifies the tags Claude Code writes into user entries (`classifyHarnessText`).
- `toolMeta.ts` - per-tool-call meta (`countLines`, `trimmedChurn`), strict readers.
- `webReply.ts` - recognises web replies and peer wrappers in user text (`parseWebReply`, `stripPeerWrapper`).
- `*.test.ts` - tests of the file with the same name (`harness`, `toolMeta`, `webReply`).
