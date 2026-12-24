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
