# Model passed to a resume (2026-12-06)

Follows b9 of adopt-bg.md. Environment: Bedrock, Claude Code 2.1.337, Windows. Each call: `claude -p "say ok" --model <x> --tools "" --no-session-persistence --output-format json` in an empty temp folder (`/tmp/am-model-8ML9pd`), Haiku only, one call per form.

| # | `--model` value | Result | Tag |
|---|---|---|---|
| m1 | `anthropic.claude-haiku-4-5-20251001-v1:0` (bare id of the transcript) | API 400 "on-demand throughput isn't supported" (adopt-bg.md b9, not repeated) | [M] |
| m2 | `us.anthropic.claude-haiku-4-5-20251001-v1:0` | exit 0, end_turn, modelUsage keyed by that id | [M] |
| m3 | `claude-haiku-4-5` (canonical) | exit 1, `terminal_reason: api_error`, zero tokens (error text not read, output cut) | [M] |
| m4 | `haiku` (alias) | exit 0, end_turn, modelUsage keyed by `us.anthropic.claude-haiku-4-5-20251001-v1:0` | [M] |

Not measured: `haiku[1m]` and other tags (the transcript `message.model` never carries a tag, models.ts), `sonnet`/`opus` aliases (same mechanism, only haiku run), direct Anthropic API accounts, the region of a real session (a bare id has none: the prefix cannot be rebuilt reliably), `fable` (no alias known).

## Rule (code: `resumeModelArg` in transcript/models.ts)

- Every place where a transcript model becomes `--model` is `SessionHost.#resumeSettings` (adopt, adoptCheck, manual command, later resume, switch and fork/thread defaults read the owned record it fills). Fork and thread dialogs already pass an alias (`modelAliasOf`).
- Family haiku, sonnet or opus: the alias is passed. The note names the transcript id and says the alias means the latest of the family.
- Any other model: nothing is passed; the note says "the model of the conversation (<id>) was not passed to the resume: <reason>; Claude Code uses its default model".
