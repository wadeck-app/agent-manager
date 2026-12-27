# models

Models seen in transcripts: ids and context windows, usage, changes, provider, prices. `models.ts` is the subpath export `./models`.

- `models.ts` - model id table, spellings and context windows (`MODEL_TABLE`, `parseModelId`, `contextWindowOf`).
- `modelUsage.ts` - `ModelUsageAccumulator`: current and previous models.
- `modelChanges.ts` - inserts model-change entries (`insertModelChanges`, tracker state).
- `modelProvider.ts` - provider detection from signals (`detectModelProvider`, `olderVersionChoices`).
- `prices.ts` - price table and estimated cost of one assistant message.
- `*.test.ts` - tests of the file with the same name; `modelUsageCost.test.ts` covers usage cost through the tailer.
