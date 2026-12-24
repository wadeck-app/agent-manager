# Live checks: self-restart (AGENT-9), resume after restart (AGENT-18), bg adoption (AGENT-3)

Date: 2026-12-24. Windows 11, Bedrock, `claude` 2.1.358, bundle stamped `2026.12.24-1` then `-2`. Marks: [M] measured now.
Isolation: fresh temp config folder, own control port (48731, 48741), `APP_CORE_PORT=1`, `daemonSelfRestart` as noted. Real daemon (47930) and real config folder untouched.
Deviation: AGENT-18 and AGENT-3 kept the real HOME (Bedrock credentials are found through it; the guardrail forbids reading `~/.aws`). Only claude's own files (transcripts, registry) are shared with the real HOME.

## AGENT-9: daemon restarts itself after an update [M]

| # | Fact |
|---|---|
| s1 | Daemon from the bundle `-1` (detached). The installed version is the packaged `app-module/manifest.json` next to `agent-manager.cjs`. |
| s2 | Update simulated in the ISOLATED copy only: `sed` of `-1` to `-2` in `agent-manager.cjs` and `manifest.json` (what the updater replaces). `status` at once: stale WARNING, restart on update: on. |
| s3 | At the next 60 s check (about 47 s after the edit) the daemon logged `stale ... restarting now`, then `replacement started (pid 32772)`, then `daemon stopped (command)`. |
| s4 | New pid 32772 runs `2026.12.24-2` on the same control port 48731 (new API port), the old pid 26836 is gone, `self-restart.json` holds one attempt `-1` to `-2`. |
| s5 | No live Web session was involved. The "waits for a live session" branch and the loop guard were NOT run live (fakes only). Whether the replacement window is hidden was not observed. |

## AGENT-18: resume after a machine restart [M]

| # | Fact |
|---|---|
| r1 | The real config folder has NO `owned-sessions.json` now (no `.bak` either), so the 20 records of 2026-12-19 were not testable; they are not there. Cause not investigated. |
| r2 | Throwaway Haiku session through the daemon API (`POST /sessions/launch`, one message). Daemon killed with `taskkill /F` while live (machine-restart stand-in): the claude child ended with it. |
| r3 | New daemon: the record is listed by `GET /sessions` as `status: interrupted`, `resumable: true`, with the note about the lost turn. Status line: `interrupted 1`. |
| r4 | `POST /sessions/:id/resume` (no body): live again, new pid, same id. A follow-up question was answered with the word of the first turn: the conversation continued. |
| r5 | `POST /sessions/:id/stop` then record `exited`, `resumable: true`. |
| r6 | The app-core page was NOT run. That an interrupted record becomes a row when the daemon answers is from the code (`sessionFromOwned`, `statusOf` handles `interrupted`) and the API output only. With the daemon down the rows do not exist (see AGENT-18 todo). |

## AGENT-3: bg adoption end to end [M]

| # | Fact |
|---|---|
| a1 | `claude --bg --model haiku --name am-adopt-bg-probe2 "<trivial>"` needs a trusted folder (a temp folder was refused: "Workspace not trusted"); an empty subfolder of this repo (`.claude/session/am-bg-probe`, gitignored) was accepted. |
| a2 | `GET /sessions/:id/adopt-check`: `state: bg`, `bg.jobId` from `agents --json --all`, no kill offered. |
| a3 | `POST /sessions/:id/adopt`: 200, `from: bg`, `readiness: free`, new X1 child pid, same session id. The bg model process and the job pid were gone; supervisor `not running` afterwards. |
| a4 | A follow-up question was answered with the word of the bg turn: same conversation. |
| a5 | Audit: `stop` (`hostKind: bg`, `via: adopt`, `how: claude-stop`, `jobId`), `resume`, `adopt` (`from: bg`). The job stayed in `claude agents` as `done` until `claude rm`. |
| a6 | The model note says the transcript model `claude-haiku-5-5` was passed as the alias `haiku`; worked on Bedrock. |
| a7 | Not run: busy bg session, permission prompt waiting, supervisor not answering, git worktree (b11 of adopt-bg.md), the UI dialog, reverse X1 to bg (not built). |

## AGENT-1 (M0e): both reply transports against a real interactive session [M]

Setup: `hc run --bg --no-parent --no-notify --name am-m0e-probe --cwd .claude/session/am-bg-probe claude --model haiku` (terminal t13, session `efad3433`, Haiku 5.5 on Bedrock, no trust prompt in that folder). CLI of the installed build `2026.12.24-370`, run in an isolated env (temp `AGENT_MANAGER_CONFIG_DIR`, `XDG_CONFIG_HOME`, `APP_CORE_PORT=1`; HOME real). One message per transport, via `agent-manager reply --session <id> --json`.

| # | Fact |
|---|---|
| t1 | `transport list --session`: both `available`; socket "peer message (wrapped by Claude Code)", hc "typed prompt (as the user)" and names t13. |
| t2 | Socket: record `state: sent`, `transportId: socket`; CLI wall time 3.2 s (includes node start); the session answered `SOCK-OK` in 3 s. |
| t3 | Socket transcript user line: `origin {kind: peer, from: unknown, msg_id: <our UUID>}`, `promptSource: system`; the terminal shows "Another Claude session sent a message:" plus the peer-origin warning paragraph; our text is intact on line 2 (reply marker `none`). |
| t4 | hc: `transport set hc --session` prints a warning that the agent cannot tell it from typing. Record `state: sent`, `transportId: hc`, audit `started: true`; wall time 3.3 s; answered `HC-OK`. |
| t5 | hc transcript user line: `origin {kind: human}`, `promptSource: typed`, text exact, no wrapper, no `<hc` tag. |
| t6 | Never-"confirmed" rule holds: both records end at `sent` (no `confirmed` for either); the audit holds one line per message with `msgId`. |
| t7 | Isolated config received only `audit/`, `logs/`, `transports.json`, `config.yml`; nothing in the real config folder. |
| t8 | No refusal, no garbled text, no blocked dialog. Only two messages sent; no other terminal or session was written to. |

Not verified: busy session (queued send), open dialog (`blocked` refusal live), draft wait, long or multi-line text, image paths, the Web UI delivery state, delivery confirmation from the transcript.

Cleanup: terminal t13 killed (`hc kill`) then removed (`hc rm`), absent from `hc ls --all`; pid 27792 gone. Left: stale registry file `~/.claude/sessions/27792.*` (Claude Code does not remove it on a kill, see `hc-transport.md`), transcript `~/.claude/projects/C--Workspace-Tooling-agent-manager--claude-session-am-bg-probe/efad3433-*.jsonl`, the temp config folder under the system temp dir (`/tmp/tmp.dGM3qgIZ0r`).
