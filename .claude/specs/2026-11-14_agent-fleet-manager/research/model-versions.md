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
