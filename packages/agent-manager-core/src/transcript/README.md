# transcript

Reader of Claude Code transcripts (`~/.claude/projects/<slug>/<sessionId>.jsonl`): incremental tailing into a normalised model, plus the facts derived from it. Subpath exports `./transcript` (`index.ts`) and `./models` (`models/models.ts`).

- `index.ts` - public API of the subpath export.
- `testFixtures.ts` - test-only builders of transcript lines (excluded from the build).
- `read/` - location, byte windows, tailer, sub-agent files.
- `entries/` - normalised model and the code that builds it from lines.
- `facts/` - activity, in-flight work, adopt readiness, resume facts, older-session summaries.
- `models/` - model ids and windows, usage, changes, provider, prices.
