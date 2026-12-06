# Launching OpenCode and Codex from agent-manager

Date: 2026-12-06. Read-only study: no session launched, no model call. Tags: [M] measured here (help output, file listing, read-only query), [C] read in this repo's code, [U] unmeasured (needs a test before use).

## Answer to the user question

The New session dialog launches only Claude Code because every launch path is written for `claude`: argument builders, stream-json protocol, registry discovery, transcript parser, permission-dialog parser. v4 "OpenCode and Codex adapters" is Parked (`_index.md:19`, `architecture.md:245`, principle P-4 `guiding-principles.md:21`); nothing is implemented. The only trace is cosmetic: `harness.ts:2-4` maps program names to chips (CC / OC / Cx), but no code produces an OC or Cx session (see section 4).

## 1. Installed, and where sessions live

| | OpenCode | Codex |
|---|---|---|
| Installed [M] | yes, `opencode` 1.19.6 (`C:\ProgramData\chocolatey\bin\opencode.exe`, npm shims in `C:\App\nodejs`) | yes, `codex-cli 0.174.0` (npm shim in `C:\App\nodejs`) |
| Session store [M] | SQLite `~/.local/share/opencode/opencode.db` (`opencode db path` prints it); table `session` has id, directory, title, model, agent, time_created, time_updated, parent_id, permission; 1104 rows on this machine. Also `storage/`, `tool-output/`, `snapshot/` | `~/.codex/sessions/YYYY/MM/DD/rollout-<ts>-<uuid>.jsonl` (361 files), plus `session_index.jsonl` (id, thread_name, updated_at), `state_5.sqlite`, `thread_history_1.sqlite`. First line of a rollout: `session_meta` with id, cwd, cli_version, model_provider. Later types seen: `turn_context`, `response_item`, `event_msg`, `task_started`, `task_complete`, `token_count` |
| Liveness registry like `~/.claude/sessions/<pid>.json` | none found [M]: no pid file in either folder | none found [M] |
| Existing herdr integration [M] | `~/.config/opencode/plugins/herdr-agent-state.js` (managed by herdr, reports agent state over a socket) | `~/.codex/hooks.json` SessionStart hook runs `herdr-agent-state.ps1` |

Does agent-manager read OC or Cx sessions anywhere? No [C]: grep of `packages/` finds only `harness.ts` (+ test) and the bundles. `readSessionRegistry` reads `~/.claude/sessions` only (`sessionsDir.ts:15`); the transcript path is `~/.claude/projects` (`transcriptPath.ts:20`).

Both stores are readable without the tool: Codex rollouts are JSONL (same reading style as Claude transcripts); the OpenCode db needs SQLite (Node 24.22.1 here [M], `node:sqlite` availability and WAL read-while-written behaviour [U]).

## 2. Programmatic, headless, resume, stream, approvals (from `--help` only)

| Need | OpenCode 1.19.6 | Codex 0.174.0 |
|---|---|---|
| Headless one-shot | `opencode run [message..]` [M] | `codex exec [PROMPT]` (prompt from stdin if absent) [M] |
| Structured output | `run --format json` ("raw JSON events") [M]; event schema [U] | `exec --json` ("events to stdout as JSONL") [M]; schema [U] |
| Structured INPUT (multi-turn on one process, like `--input-format stream-json`) | none seen in `run --help` [M]. Alternatives: `opencode serve` (headless HTTP server, `--port`, `--hostname 127.0.0.1`, basic auth via `OPENCODE_SERVER_PASSWORD`) and `opencode run --attach <url>`; `opencode acp` (Agent Client Protocol server). Endpoints and events [U] | none seen in `exec --help` [M]. `codex app-server` ([experimental], subcommands `daemon`, `proxy`, `generate-ts`, `generate-json-schema`: the protocol is generated, so typed) and `codex exec/--remote <ADDR>` (ws/unix). Also `codex queue` ("Queue a message for an existing session"). Protocol [U] |
| Resume by id | `run -s <id>` / `-c`; `--fork` forks [M] | `codex resume <SESSION_ID> [PROMPT]`, `codex exec resume <id>`, `codex fork`, `codex exec fork <id>` [M] |
| New session with a chosen id | no flag seen [M] (Claude has `--session-id`, the module relies on it: `streamJsonArgs.ts:119`) | no flag seen [M] |
| Model | `-m provider/model`; `opencode models [provider]` lists them [M] | `-m <MODEL>`, `-c model=...`, `-p profile`; no list command seen [M] |
| Permission control | `run --auto` (auto-approve what is not explicitly denied); finer rules in config (`permission` column in session, `permission` table) [M]; behaviour of a prompt in `run` without a TTY [U] | `-s read-only / workspace-write / danger-full-access`, `-a on-request / never`, `--dangerously-bypass-approvals-and-sandbox` [M]; `exec` shows no `-a` in its help [M]; how an approval is asked and answered over `--json` or app-server [U] |
| Folder trust | none seen | `--trust` ("save trust for this project"), `--skip-git-repo-check` [M] |
| Interrupt / stop | process kill is the only thing proven by help; protocol interrupt [U] | same [U] |
| Provider auth | `opencode providers` | `~/.codex/config.toml` here uses Bedrock with an AWS profile [M]; env of the child matters like Claude on Bedrock (`HcLauncher.ts:23`) |

Reading: neither tool has a drop-in equivalent of the Claude stream-json duplex pipe in its CLI help. Each has a server mode (OpenCode HTTP/ACP, Codex app-server) that is the likely structured host, [U] until a protocol probe (no model call needed for the handshake and schema generation, a model call for events).

## 3. The three hosts

| Host | What it does for Claude [C] | OpenCode | Codex |
|---|---|---|---|
| Terminal (hc, X3) | `hc run --bg ... claude <args>` (`HcLauncher.ts:82`), then links the terminal to the registry entry by `foreground.pid` (`:227`), replies by `hc send`, approvals by `hc keys` | Command line is trivially `opencode [project] -m .. -s <id>`. Linking needs another key: foreground pid has no registry, so match by cwd + creation time in `opencode.db` [U] | `codex -C <dir> -m .. -s .. -a ..`; link by cwd + `session_meta` of a new rollout newer than launch [U]. Resume `codex resume <id>` |
| Web (stream-json, X1) | child process owned by the daemon, duplex stream-json (`StreamJsonSession.ts:14`) | needs a new session class over `opencode serve` (HTTP+events) or `acp` | needs a new session class over `app-server` |
| Background (X2) | `claude --bg` + `claude agents --json` supervisor (`BgLauncher.ts:9`) | no equivalent seen [M]; `serve` is a daemon but not a session supervisor [U] | no equivalent seen; `codex agents`, `remote-control` unclear [U] |

Smallest host: Terminal. Largest work: Web. Background: not applicable (Claude-specific supervisor).

## 4. What the dialog needs and what the rest assumes about claude

Dialog needs: a Tool choice (Claude Code / OpenCode / Codex); model list per tool (`launchForm.ts:45-50` is hard-coded to haiku/sonnet/opus, OpenCode has `opencode models`, Codex has none); permission modes per tool (`launchForm.ts:53-58` are Claude modes; Codex has sandbox + approval pair, OpenCode has `--auto` and config); folder trust per tool (`NewSessionDialog.tsx:149` text and `workspace-not-trusted` in `BgLauncher.ts:304` are Claude; Codex `--trust`); the Host choice limited to what the tool supports.

Assumptions about claude (file:line):

| Area | Assumption | Where |
|---|---|---|
| Launch args | `-p --input-format stream-json ... --permission-prompt-tool stdio`, `--session-id`, `--resume`, `--fork-session`, `--resume-session-at` | `streamJsonArgs.ts:80-125` |
| Program | `'claude'` on PATH, spawn | `StreamJsonSession.ts:25,198`; `BgLauncher.ts:216`; `HcLauncher.ts:82` |
| Arg checks | model / permission-mode / id shapes of Claude | `streamJsonArgs.ts:28-32`, `HcLauncher.ts:86-91` |
| Discovery | `~/.claude/sessions/<pid>.json` is the only session source | `sessionsDir.ts:15`, `readSessionRegistry.ts` |
| Harness label | always "Claude Code[ version]" | `present.ts:55`; `HerdrProgramIcon.tsx:9` treats a non-claude harness as a plain terminal |
| Transcript | `~/.claude/projects/<slug>/<id>.jsonl`, Claude entry model, harness tags, model ids and prices | `transcriptPath.ts:20`, `transcript/normalize.ts`, `models.ts`, `prices.ts` |
| Readiness / status | registry `status` (busy/idle/waiting), `waitingFor` | `session.ts:36-38`, `transcript/readiness.ts` |
| Reply transports | `socket` (Claude peer messaging socket), `owned` (stdin of the child), `hc` (typing) | `reply/socketTransport.ts`, `backend/daemon/ownedTransport.ts`, `reply/hcTransport.ts` |
| Approval | parses the Claude dialog ("Do you want to ...?", "Esc to cancel", "1. Yes") | `reply/HcApproval.ts:152,218` |
| Fork / thread / adopt | Claude flags and the `procStart` + registry identity proof | `streamJsonArgs.ts:107-110`; T-18, T-19, T-26, T-27 |
| Guardrails | the Claude Code plugin (bypass grants) | T-22, T-23 |
| Versions | `claude --version` probe | `host/claudeVersion.ts` |

Nearly all of that is out of reach for a Terminal-only first slice; the slice only needs the hc launch, a link, and display.

## 5. Proposal in slices

Slice 0 (study, no feature): protocol probes with zero or one tiny model call, approved beforehand: `opencode serve` GET of its OpenAPI document, `codex app-server generate-json-schema` into a temp folder, one `exec --json` and one `run --format json` on the cheapest model to record the event shapes and approval behaviour. Record in `research/`.

Slice 1 (smallest useful): Terminal host only, new session only.
- Dialog: Tool select; for OpenCode and Codex show only Host = Terminal, model free text (or `opencode models`), permission as the tool's own flags from a fixed list, no resume/fork/thread/adopt.
- `HcLauncher` generalised by a per-tool argv builder (program name + checked flags; keep `--force` refusal and no shell).
- Link terminal to session through a tool reader: Codex = new rollout `session_meta` (cwd, time) after launch; OpenCode = new `session` row by `directory` and `time_created`. Failing to link is an explicit error, never a guess (same rule as `HcLauncher.ts:15-21`).
- Display: sessions discovered by those readers get harness "OpenCode x" / "Codex x" (chips already exist). Liveness: foreground pid of the hc terminal, since there is no registry [U].
- Replies by `hc send` (the hc transport is tool-agnostic in principle [U]); remote approval NOT offered (the parser is Claude-only): the row says "answer in the terminal".
- Not in slice 1: transcript log view (new parsers), Web host, Background, fork/thread/adopt, guardrails, costs.

Risks (all [U] until tried): the hc terminal environment is that of herdr-core, not the daemon (Bedrock/AWS env for Codex and OpenCode, as measured for Claude); linking races when two launches start in one folder; the OpenCode db is shared and WAL-locked while the TUI runs; a Codex first run may show a trust or sandbox prompt that blocks like the Claude trust dialog; typed text via `hc send` into a TUI with a different input mode (bracketed paste, vim keys in OpenCode) is unmeasured; version drift (Codex 0.154 wrote rollouts here, 0.174 is installed: format change risk, `migrate-rollouts` exists).

Threat-model impact (new rows needed, not yet written): the daemon would run two more programs with the user's authority and with flags that disable approvals (`--auto`, `--dangerously-bypass-approvals-and-sandbox`, `-s danger-full-access`): the launch route is already PIN-gated (`routeClasses.ts`); the new rows must say that those flags are never offered by the dialog (allow-list of flags, like Claude's `--dangerously-skip-permissions` is not passed, `streamJsonArgs.ts:77`), that the Tool value is an enum (never a program path), that discovery now reads two more stores (info disclosure surface like T-25 for transcripts) and that the Claude guardrails plugin does NOT cover these tools (an OpenCode/Codex session runs without agent-manager guardrails: principle to state in the UI).

Slice 2: read-only log for Codex rollouts (JSONL) then OpenCode (SQLite); slice 3: Web host over the tool's server mode (needs slice 0 results and its own approval/interrupt design); Background and adopt: not planned.

## Side effects to decide

- `present.ts:55` hard-codes the harness: any new discovery source needs its own present path.
- `HerdrProgramIcon.tsx:9` and `harness.ts` already anticipate other programs; a herdr terminal running opencode/codex may already appear through herdr-provided data [U, not checked].
- Decision needed in `_index.md`: v4 is Parked; a Terminal-only slice is a scope change of out-of-scope.md ("v2, v3, v4 work during v1", `out-of-scope.md:7`).

## 6. Slice 1 measurements (2026-12-06, #189, no model call)

Tags as above. Launched `opencode` and `codex` once each with `hc run --bg` in an empty temp folder, sent nothing, killed and removed the terminals (`hc kill`, `hc rm`), deleted the folders.

- [M] **Neither tool writes its session before the first message.** OpenCode: no row in `session` 15 s after the TUI started. Codex: after the `Hooks need review` dialog was dismissed with esc (the user's `hooks.json` triggers it, so the first run in a new setup can block on it), no `rollout-*` file 11 s after the prompt appeared, no day folder for today. Consequence: a terminal launched without a first message cannot be linked to a session at launch (T-29 (c) needs a session file). Options: first message required for these tools and passed on the command line (`opencode --prompt <text>`, `codex [PROMPT]`; costs a model call at launch, never run here), or a lazy link made after the first message (record without session id until then). Decision pending.
- [M] `hc ls --json` reports `agent: "opencode"` and `agent: "codex"` for these terminals (Claude: `claude-code`). The hc transport lists only `claude-code` terminals (`hcTerminals.ts` snapshot), so a reply to these terminals needs its own match (by `foreground.pid`, or by address from the record).
- [M] OpenCode `foreground` of `hc get` is `opencode.exe` pid; Codex shows `codex`. No registry file for either, so liveness is `hc get` only.
- [M] `node:sqlite` of Node 24.22.1 opens `opencode.db` with `readOnly: true`, no warning. `session.directory` is written with forward slashes (`C:/Users/...`), `time_created` is epoch ms, `parent_id` null for a root session. Codex first line: `type: session_meta`, `payload.{id, cwd, cli_version, timestamp}`; it is large (base instructions), the reader takes up to 512 KB to find its end; day folders use the local date.
- [C] Implemented and tested in `agent-manager-core/src/launch/` (`toolArgs.ts`: enum + allow-list, `toolSessionStores.ts`: read-only readers). Not wired into the launcher, the host, the routes or the dialog.
- [U] `hc send` typing into these TUIs; the Codex trust and hooks dialogs blocking a launch; a locked OpenCode database while its TUI writes (the reader has a 2 s busy timeout and fails loudly).

## 7. Slice 1 wiring (2026-12-06, #189)

- [M] `hc run --bg ... <program>` with a program not on the PATH fails at once (exit 1) with `{"error":{"kind":"spawn_failed","message":"cannot start \"x\": x: not found on PATH","hint":"check the program name and cwd"}}`; no terminal is created. The launcher maps it to `tool-not-found` (PATH of herdr-core, not of the daemon). Measured with a nonexistent program name, no model call.
- [C] Terminal match for replies: the record keeps the `hc` address; the transport reads `hc get` of it now and accepts it only while `foreground.name` (without `.exe`, lower case) equals the tool. Foreground names measured above (`opencode.exe`, `codex`).
- [C] Lazy link (D59): poll of the stores every 5 s (6x after 10 min, 12x after 1 h) while a live record has no tool session; one new session of the folder since the launch and not linked elsewhere = link; two, or a rival unlinked terminal of the same tool and folder = sticky `ambiguous-tool-session`; unreadable store = error cleared by the next good read.
- [C] Delivery of a reply typed into these terminals is never confirmed (no transcript read): state `sent`, reason says so.
- [U] Still unmeasured: `hc send` typing into these TUIs, end-to-end link with a real first message, a terminal that ended (the record stays live until forgotten).
