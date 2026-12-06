# Adopting an external session into X1 (#71 slice A)

Date: 2026-12-05. Windows 10, `hc` 0.1.23. Builds on `adopt-host-switch.md` (identity holds across hosts, readiness rule, flows table). No `claude` was started and no model was called: only read-only `hc` queries and code reading.
Marks: [M] measured now, [R] read in this repo, [U] unknown, not measured.

## Decision

An EXTERNAL session (in the Claude Code registry, not in `owned-sessions.json`) is resumed as a Web session (X1) with the same id. Three cases, one entry point `SessionHost.adopt(id, {force})` and one read-only `SessionHost.adoptCheck(id)`:

| State (`adoptCheck`) | What `adopt` does |
|---|---|
| `hc`: one live registry entry whose pid is the foreground pid of one live herdr-core terminal | Readiness recomputed; stop like the switch (`hc keys ctrl+c ctrl+c` when free, `hc kill` after `force`); wait for the end; resume X1 |
| `other-terminal`: one live entry, no hc terminal proved (none, ambiguous, hc unreachable) | Refuses `adopt-process-alive` (409). Never signals the process. The page tells the user to exit it (Ctrl+C twice) and polls `adopt-check` |
| `ended`: no live entry | Resumes as it is (a stale registry file of a dead pid is ignored and noted) |
| `held` (2+ live entries), `owned` (daemon lists it) | Refuses `session-held` / `adopt-owned` |

Slice A has no end-by-pid. Slice B adds it behind the `procStart` proof and a typed confirmation: see `proc-start.md` (T-27).

## Design

- Record: the new entry point creates the `OwnedSessionRecord` (hostKind `stream-json`, status `live`) only after the child started and the file was written. `resume()` and `launch()` cannot do it: `resume` needs an existing record, `launch` generates the id.
- Reused as they are: `#readiness` (classifier), the per-id lock `#switching` (a second adopt of an id fails `switch-in-progress`), `#assertNotHeld` / `#proveNotHeld` (holder check, `session-held`), `#stopSource` (keys / kill, draft check, wait), `#audited` lines (`stop` with `via: adopt`, `resume`, `adopt`), the `force` rule and the `switch-not-ready` refusal the page already turns into a confirm dialog.
- Added: `HcControlLike.findByPid(pid)` (live Claude Code terminal by foreground pid; `hcTerminals.resolvePid`), `readResumeFacts(path)` (folder, last real model, last permission mode from the transcript), `GET /sessions/:id/adopt-check`, `POST /sessions/:id/adopt`.
- Folder, model and mode are never taken from the caller (`parseAdoptBody` accepts only `force`). Folder: the registry entry, else the first `cwd` of the transcript; it must be an existing absolute folder (`adopt-cwd-unknown`, `adopt-cwd-missing`). Model: the last real assistant `message.model`, checked by `assertModel`. Mode: the last `permissionMode` line, checked by `assertPermissionMode`.
- Passed explicitly because `--resume` re-applies user defaults (a8). A fact the transcript lacks is left out and SAID in `notes` (no model: Claude Code default; no mode: default mode). `bypassPermissions` is never re-enabled (Claude Code does not restore it either, a7): the Web session asks in the page and the notes say so.
- The terminal that was ended is NOT removed with `hc rm` (the daemon did not start it, unlike the switch); the notes give the command.
- After the stop, a start that fails lists the session as `exited` with its model and mode, so Resume is one click away; the error carries the manual `claude --resume` command (`adopt-target-failed`). No stop, no record.
- UI: an icon button "Adopt into Web" in the header of a live discovered session opens a dialog hosted by the workspace (`AdoptProvider`), not by the header: when the user exits the process the registry file goes, the row leaves the list and the header unmounts, the dialog must keep waiting. The "not in the list" page offers the same button for an ended session. The dialog looks first (`adopt-check`, no PIN), polls every 2 s only while the answer is `other-terminal`, shows the reasons of the row hint with "Adopt anyway" (the only button that sends `force`), and ends on a "Session adopted" step that lists the notes. The adopt POST is PIN class (`sensitive`), the check is a plain read.

## Measurements

| # | Fact | Mark |
|---|---|---|
| e1 | `hc ls --json` rows have `agent` (`claude-code` for a terminal whose foreground is claude), `address`, `state`, `status`, `cwd`; `hc get --json -- <t>` has `foreground.argv` and `foreground.pid`, `argv` of the terminal program | [M] hc 0.1.23 |
| e2 | A user terminal can run `powershell.exe -NoExit` (terminal `argv`) with `claude.exe` as `foreground` and `agent: claude-code` (t2, t3, t4 of this machine). Ctrl+C twice there ends claude and leaves the shell: the terminal does NOT finish, so "terminal finished" is not the end signal for an external terminal. The code ends the wait when the terminal finished OR its foreground pid is no longer the claude pid, AND no live registry entry holds that pid | [M] shape, [R] code, [U] the foreground after claude exits in a shell terminal (not measured: needs ending a real claude) |
| e3 | A terminal whose program is a shell is `agent: powershell.exe` until claude is its foreground (t5 of this machine) | [M] |
| e4 | The registry pid equals `foreground.pid` of the one terminal that runs it (earlier: 2 of 2; `reply/hcTerminals.ts`) | [R] |
| e5 | Real transcripts hold `{"type":"permission-mode","permissionMode":"bypassPermissions"|"default"|...}` lines, user lines with `permissionMode`, assistant lines with `message.model` (e.g. `claude-sonnet-5-5`), and `cwd` on every line (JSON-escaped backslashes on Windows) | [M] read of one local transcript |
| e6 | The registry entry is removed on a clean exit (a10), so an exited session leaves the list; only a kill leaves a stale file (a11). The page therefore cannot rely on the row after the user exits the process | [R] a10, a11 |
| e7 | `hc kill` on a terminal that runs a shell closes the whole terminal (the shell too): the dialog says so before the user confirms | [R] hc kill semantics, [U] not measured on a shell terminal |

## Tests

Core `SessionHost.adopt.test.ts` (25: hc idle, shell terminal, busy refused and forced, keys ignored, start fails after the stop, other terminal and hc down, two holders, ended, stale file, bg holder, bypass / no model / bad model, refusals before any stop, lock, live cap, `adoptCheck`), `resumeFacts.test.ts`, `HcControl.test.ts` (`findByPid`), `validation.test.ts` (`parseAdoptBody`); daemon `adopt.test.ts` (HTTP codes, body, methods, wiring); module `ownedAdopt.test.ts` (proxy, PIN class, CSRF, `switch-not-ready` marker); UI `adoptExternal.test.ts`, `AdoptDialog.test.tsx`, `Workspace.adopt.test.tsx` (the dialog survives the row leaving the list). No integration test with a real claude was written or run.

## Not done

- (Done in slice B, see `proc-start.md`: end by pid of a process in another terminal.)
- (bg sessions: see `adopt-bg.md`) a claude that is not the foreground program of its hc terminal (reported `other-terminal`), other machines (`machine/t7`).
- An ended session is adoptable only while the dialog is open or from its "not in the list" page by URL; the list does not show ended external sessions.
- Real-claude integration of the hc case (shell terminal, then adopt): [U] e2.
