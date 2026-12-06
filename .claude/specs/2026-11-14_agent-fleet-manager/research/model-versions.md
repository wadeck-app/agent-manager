# Model versions in the launch dialog (2026-12-06)

Environment: Bedrock (CLAUDE_CODE_USE_BEDROCK=true, AWS_PROFILE set, no AWS_REGION in env), Claude Code 2.1.337. Temp dir: /tmp/am-mv-5nW5Rj (empty).

## Measured

| # | `--model` | Result | Tag |
|---|---|---|---|
| v1 | `claude-haiku-4-5` | exit api_error, zero tokens (error text cut by the command, not read) | [M] |
| v2 | `claude-haiku-5-5` | end_turn, modelUsage keyed `claude-haiku-5-5` | [M] |

- `claude --help`: `--model <model>`: "Use an alias for the latest model (e.g. 'fable', 'opus', or 'sonnet') or a model's full name." No list command or flag in the help [M].
- Env: `ANTHROPIC_DEFAULT_SONNET_MODEL=claude-sonnet-5-5`; `~/.claude/settings.json` `model` = `claude-sonnet-5-5` [M].
- Last 20 transcripts: `requestedModel` = `claude-sonnet-5-5` (63409) and `claude-haiku-5-5` (73); `message.model` = `us.anthropic.claude-sonnet-5-5` / `claude-sonnet-5-5` / `us.anthropic.claude-haiku-5-5`. So here `requestedModel` has NO region prefix: the prefix is added by Claude Code (the response model carries it) [M].
- Consequence: the canonical short id works for the 5.x models on this Bedrock account (no date suffix) but not for `claude-haiku-4-5` (v1), whose Bedrock id is dated (`...-20251001-v1:0`, resume-model.md m2). Why v1 fails is NOT measured (error text unread).

## Not measured
Region discovery, `/model` picker source, direct Anthropic API ids, `sonnet`/`opus` alias targets, other versions (4.6, 4.8, 5, fable).

## Provider detection rules (#190, 2026-12-06, no model call)

Read-only probes on this machine (key names only, no values except the flags). Tags: [M] measured here, [D] documented by Claude Code, NOT seen here.

| # | Signal | Finding | Tag |
|---|---|---|---|
| p1 | env of the daemon: `CLAUDE_CODE_USE_BEDROCK` | `true`; also `AWS_PROFILE` (value not recorded) | [M] |
| p2 | `~/.claude/settings.json` `env` block keys | `CLAUDE_CODE_USE_BEDROCK`, `AWS_PROFILE`, `CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR`, `MCP_DISCOVERY_CACHE` (so the flag lives in both places) | [M] |
| p3 | `CLAUDE_CODE_USE_VERTEX`, `CLAUDE_CODE_USE_FOUNDRY` as the Vertex and Foundry flags | not set here | [D] |
| p4 | Truthy spellings `1`, `true`; `true` seen here | `1` not seen here | [M] true / [D] 1 |
| p5 | Last 40 transcripts (tail 256 KB each, 9085 files in total): `message.model` and `requestedModel` | `us.anthropic.claude-sonnet-5-5` (433), bare `claude-sonnet-5-5`, bare `anthropic.claude-haiku-4-5-20251001-v1:0` (20, refused by `--model`, resume-model.md m1), and `us.anthropic.claude-haiku-4-5-20251001-v1:0` as `requestedModel` (18) and `message.model` (9) | [M] |
| p6 | Vertex spelling `claude-x@YYYYMMDD` in transcripts | not seen here | [D] |

Rules the code relies on (`transcript/modelProvider.ts`):

1. A flag counts when truthy (`1`, `true`, `yes`, `on`, any case); falsy is `0`, `false`, `no`, `off`, empty. Any other value is reported as unreadable and the provider is unknown.
2. Sources: the env of the daemon (what `claude` inherits) and the `env` block of `~/.claude/settings.json`. Project settings are NOT read (a folder can override: stated in the answer). Two sources that name different providers, or two flags, make the provider unknown.
3. No flag anywhere: the transcripts decide only if every recognised id agrees (a `<geo>.anthropic.` prefix means Bedrock, `@YYYYMMDD` means Vertex). First-party API is NEVER inferred (a bare id is also seen on Bedrock, and a gateway looks the same): the provider stays unknown.
4. Older versions (not the 5.x rows) are offered ONLY on Bedrock and ONLY with an id that a recent transcript carries WITH its region prefix (`us.anthropic.claude-haiku-4-5-20251001-v1:0`), used as is (tag removed). No id is built from a table, a date or a region. Measured accepted: the Haiku 4.5 id (resume-model.md m2). Same rule for the other models is NOT measured (no model call made): an id the account refuses fails at the first message, as the 5.x rows do.
5. Vertex, Foundry, unknown: no older version offered; the tooltip says why. No id of these providers is verified, so none is offered (needs a call on such an account).
