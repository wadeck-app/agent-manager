# facts

What the entries say about a session: activity, work in flight, adopt readiness, resume facts, summaries of older sessions.

- `activity.ts` - `ActivityAccumulator`: activity summary folded entry by entry.
- `inFlight.ts` - what is in flight in the tail (calls without result, background tasks), for adopt readiness.
- `readInFlight.ts` - `readInFlight`: reads the tail window and returns the in-flight facts.
- `readiness.ts` - adopt readiness: can the host of a session change now (`classifyReadiness`, `AdoptReadiness`).
- `resumeFacts.ts` - folder, model and permission mode an external-session resume needs.
- `olderSummary.ts` - summary of an older session from its head and tail bytes.
- `*.test.ts` - tests of the file with the same name; `compactSummary.test.ts` covers compact summaries through the tailer and `ActivityAccumulator`.
