# procStart: proving a registry pid is still the process that wrote it (#71 slice B)

Date: 2026-12-05. Windows 10, Claude Code registry of this machine (8 files read, values not recorded). Marks: [M] measured now, [R] read in code, [U] not measured.

## Facts

| # | Fact | Mark |
|---|---|---|
| p1 | A registry file holds `pid`, `startedAt` (epoch ms), `procStart` (string of 18 digits), `pidDomain` (`win32:<host>`), plus the fields already known | [M] |
| p2 | `procStart` is the process creation FILETIME: equal to `(Get-Process -Id <pid>).StartTime.ToFileTimeUtc()` for 7 of 7 live `claude` processes, difference 0 | [M] |
| p3 | `startedAt` is 3.2 to 5.5 s after `procStart` (Claude Code startup); not usable for the comparison | [M] |
| p4 | One of the 8 files (pid 18532, last status update days old) pointed at `Docker Desktop`, start time 64 h after the registry `procStart`: a real pid reuse, shown alive by the pid-only check | [M] |
| p5 | `Get-Process` name of the claude program is `claude` | [M] |
| p6 | One PowerShell spawn answering for several pids costs about 200 to 340 ms (1 pid each time, measured 8 times); a batch is one spawn | [M] |
| p7 | The `procStart` format on macOS and Linux (and whether the field exists there) | [U] |

## Design

- `processIdentity.ts` (core): `ProcessInspector.inspect(pids, {fresh})`, Windows only through `powershell.exe -NoProfile -NonInteractive` with an argv array; the script is built from validated integers. Answers are `found` (name, FILETIME), `absent`, or `unknown` with a reason; `unknown` is never cached. Other platforms answer `unknown` ("implemented on Windows only"): no guess.
- Tolerance 1 s between registry and OS (measured 0).
- `readSessionRegistry(dir, {inspector})`: opt-in, one batched question for the pids that exist. Match: `livenessCheck: 'proc-start'`, alive. Mismatch or absent: NOT alive, `livenessDetail` names the new program. Unknown (no procStart, PowerShell failed, other platform): `livenessCheck: 'unknown'`, `alive` keeps the pid answer, reason in `livenessDetail`. Reason for keeping alive: showing a live session dead would let an adoption resume it beside the running process (two writers); every destructive action requires `proc-start`, never `unknown`.
- Without an inspector the liveness stays `pid-only`. The CLI `transport` command (`processInspector.ts`, `AGENT_MANAGER_PROC_CHECK=off` as in the module) and the reply service (`inspector` dependency) use it: `transport list --session` refuses a reused pid ("not running", reason, nothing probed) and warns on `unknown`; `send` refuses it with `session-dead` and puts a `livenessWarning` on the delivery record for `unknown`.
- Module: all registry reads go through `backend/registryRead.ts` (shared inspector, 10 s cache); the daemon's `SessionHost` default reader uses its own.
- Cost: one spawn per cache expiry for the whole list, not one per session.

## Kill by pid (decision 66, T-27)

`POST /owned/:id/adopt-kill {confirm, force?}` (module, PIN) -> `POST /sessions/:id/adopt-kill` (daemon). Order in `SessionHost.adopt` with `stopProcess`: confirmation (short session id or pid) -> same look, lock, readiness and `force` rule as slice A -> holder check -> registry re-read (one live entry, same pid and procStart) -> fresh inspection (`claude` program AND start time matches) -> `taskkill /PID <pid> /T /F` (argv, no shell; elsewhere SIGTERM then SIGKILL) -> wait for death (a pid taken by another program counts as gone) -> proof no holder -> resume X1. Audit: `stop` with `how: by-pid`, `adopt` with `killed: true`.

Not measured [U]: what the user's terminal window shows afterwards; whether `/T` also ends a tool child detached from claude (the note says it may survive); a real end of a real claude was NOT run (tests use fakes only).

## UI

The detail header shows a warning chip "Not proved running" (tooltip: what is known and the reason) for an alive session with `livenessCheck: 'unknown'` (`LivenessChip.tsx`; scenario `liveness-unproved`).

## Not done

- (done, #173) `HcLauncher` default registry reader: same inspector, `AGENT_MANAGER_PROC_CHECK=off` rule and `unknown` semantics as the other readers.
- macOS / Linux format of `procStart` (p7): kill by pid is refused there with the reason.
- bg sessions: see `adopt-bg.md`.
