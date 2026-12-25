# Older sessions: title and first prompt in transcripts (AGENT-18 step 1)

Measured 2026-12-25 with `.claude/session/am18-measure.js` and `am18-extra.js` (read-only: head 64 KiB, tail 256 KiB).
Sample: 20 files, not 30: only 20 direct `*.jsonl` exist under `~/.claude/projects/*/`. 10 of them fit in head+tail (read whole). Small sample: counts are indicative.

## 1. Title lines

| type | fields | where (files) | files having it |
|---|---|---|---|
| `custom-title` | `type`, `customTitle`, `sessionId` | tail (all), also head (6) | 10/20 |
| `agent-name` | `type`, `agentName`, `sessionId` | tail (all), also head (6) | 10/20 |
| `ai-title` | `type`, `aiTitle`, `sessionId` | tail only | 5/20 |

- No title type: 9/20 files.
- `custom-title` and `agent-name` are re-appended many times (63 lines in the tail windows, 10 files): the LAST one in the tail wins. Distinct `customTitle` values per file: 1 (no file had two).
- `ai-title`: 28 lines in tail windows; never in head.
- Unknown: precedence between `custom-title`, `agent-name`, `ai-title` when several exist (not measured; all 10 `custom-title` files also have `agent-name`).
- Other types seen (no title): `last-prompt` (head 4 lines, tail 98 lines), `mode`, `permission-mode`, `queue-operation`, `atis-latch`, `api-request*`, `call-started`, `cost-state`, `tools-used`.

## 2. Sibling folder

- `<sessionId>/` exists for 9/20 files; contents: `custom-title.json` (9), `subagents/` (7), `tool-results/` (5).
- `custom-title.json` fields: `customTitle` (string), `by` (string), `at` (string). 9/9.
- Value equals the last `custom-title` line of the jsonl in 9/9 files with both; 1 file has a jsonl `custom-title` and no folder; 0 with a json only.
- Unknown: which is written first, and whether `by` separates user rename from automatic.

## 3. First real user prompt

First `user` entry of the head, by first marker:

| first user entry | files |
|---|---|
| plain text | 7 |
| meta, plain text (`isMeta`) | 3 |
| `<system-reminder>` | 5 |
| `<local-command-caveat>` | 4 |
| `<command-message>` | 1 |

Marker counts over all head `user` entries before the first real one: `isMeta` + plain 9, `isMeta` + `system-reminder` 5, `command-message` 5, `isMeta` + `local-command-caveat` 4, `command-name` 4, `local-command-stdout` 1.

Real prompt (not `isMeta`, not one of the markers above, not a tool result), in the head 64 KiB:
- first user entry is real: 7/20
- real after harness entries: 2/20
- none found in the head: 11/20 (cause not measured: not checked whether the prompt is later than 64 KiB or whether the filter wrongly treats it as harness)

## 4. First `cwd`

- A `cwd` string is on an entry of the head 64 KiB in 20/20 files; at entry index <= 8 (max).
- Unknown: files whose first line exceeds 64 KiB (none in the sample).

## Consequences (for the step 2 design)

- Title: read the tail; take the last `custom-title`, else `ai-title`; head only as a fallback for `custom-title`/`agent-name`. `custom-title.json` is a cheaper source for a renamed session (9/20).
- First prompt: not reliable from the head 64 KiB alone (11/20 none): needs a decision on a larger window or `last-prompt` lines (tail), unmeasured.
