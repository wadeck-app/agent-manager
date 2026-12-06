# Adopting a bg session (`claude --bg`) into X1 (#71, last part)

Date: 2026-12-06. Windows 10, Bedrock, `claude` 2.1.337. Builds on `adopt-external.md`, `proc-start.md`, `session-launch-options.md` (Round 4). Marks: [M] measured now, [R] read in code, [U] not measured.

## Measurements

One throwaway Haiku bg session (`claude --bg --model haiku --permission-mode default --name am-adopt-bg-probe "<trivial prompt>"` in an empty trusted temp folder), then `claude stop`, then two X1-style resumes (one Haiku message each). No other session was touched; no supervisor existed before (`claude daemon status`: not running, no live bg session on the machine).

| # | Fact | Mark |
|---|---|---|
| b1 | Registry file `<pid>.json` of the bg `claude` (pid = the model process, not the supervisor): `kind:"bg"`, `entrypoint:"cli"`, `jobId:"<8 hex>"` (the short id), `sessionId`, `pid`, `procStart` (18 digits), `pidDomain`, `status:"idle"`, `name`, `messagingSocketPath`, `unwatched:true`. A `.key` file sits beside it | [M] |
| b2 | `Session.kind` / `entrypoint` are parsed by the reader; `jobId` is NOT parsed (the job id comes from `agents --json`) | [R] |
| b3 | Process tree: transient supervisor `claude.exe daemon run --origin transient` (started by `claude --bg`) -> `claude.exe --bg-pty-host <pipe> 200 50 -- claude.exe --session-id ...` -> the registry pid. Not an hc terminal: `hc` cannot find it, so today `adoptCheck` calls it `other-terminal` and offers the kill by pid | [M] tree, [R] adoptCheck |
| b4 | `claude agents --json --all` while the turn is finished and the process alive: `{pid, id:"1fda03b0", cwd, kind:"background", startedAt, sessionId, name, status:"idle", state:"done"}`. `state:"done"` WITH `pid` and `status` = alive | [M] |
| b5 | `claude stop 1fda03b0` printed `stopped 1fda03b0`, exit 0, in under 6 s: the three processes (model, pty host, supervisor) were all gone 6 s later; the registry file and its `.key` were removed; `daemon status`: not running | [M] |
| b6 | After the stop `agents --json --all` still lists the job: `state:"done"`, NO `pid`, NO `status` (an idle finished job is not `stopped`). `~/.claude/jobs/<id>/{state.json,timeline.jsonl}` stay. The transcript stays (`projects/<folder>/<sessionId>.jsonl`, 49 then 91 lines) | [M] |
| b7 | So the existing holder rule (`agent.state` not `stopped`/`failed` = holds) is wrong for a finished and stopped job: `done` without `pid` would refuse every later adoption (`session-held`) | [M] + [R] `#assertNotHeld` |
| b8 | `claude --resume <sessionId>` as the X1 child (`-p --input-format stream-json ... --resume <id> --model haiku --permission-mode default`) after the stop: init `session_id` equals the bg session id; the model answered "PONGBG", the word of the bg turn: same conversation, same id. Exit 0 when stdin closed. No registry file left | [M] |
| b9 | The transcript `message.model` of a bg Haiku session on Bedrock is the bare id `anthropic.claude-haiku-4-5-20251001-v1:0`. `--model` with that value: API error 400 "on-demand throughput isn't supported" (the turn failed, an error line was added to the transcript). `--model haiku` worked (init model `us.anthropic.claude-haiku-4-5-...`). So `adopt` passing the transcript model can break on Bedrock (it also affects the hc / other-terminal cases) | [M] |
| b10 | `~/.claude/jobs/<id>/state.json` holds `respawnFlags` (`--permission-mode default --name ... --model haiku`): the alias the job was started with. Private format, not read | [M] |
| b11 | Not measured: stop of a BUSY bg session (turn lost? tool children?), a bg session blocked on a permission prompt, `claude stop` with the supervisor not answering, what the supervisor does with a `done` job while another bg session keeps it alive (`respawn --all`, attach), a bg session in a git repository (worktree) | [U] |

## Design

- `adoptCheck` state `bg`: exactly one live registry entry with `kind === "bg"`. The `jobId` is taken from `agents --json --all` (the entry whose `sessionId` matches), never from the registry file. No match or the supervisor does not answer: state `bg` with `bg.reason`; adopt refuses `adopt-bg-unlisted`. The pid kill is NEVER offered for a bg session (b3: the model pid is under a supervisor, what it does after a kill is [U]); `kill` is not set.
- Stop: `claude stop <jobId>` through `BgLauncher.stop` (argv, hex id checked). No typed confirmation: it is the documented stop of the supervisor, as the Ctrl+C keys of an hc terminal; the PIN gate of the adopt route stays. Busy or waiting: the same `switch-not-ready` and `force` rule as hc (the classifier reads the registry `status`, `waitingFor`, the transcript).
- After the stop: wait until the registry shows no live holder of the id (bounded by the switch stop timeout), `#proveNotHeld`, then the same resume as X1. Failure after the stop: same `exited` record and `adopt-target-failed` with the manual command.
- Holder rule fix (b7): a bg entry holds the id when it has a `pid`, or when its `state` is not `stopped`, `failed`, `done`.
- The finished job is left in the supervisor list (no `claude rm`): the user's agent view keeps its history. A note says that attaching or respawning it from agent view would start a second writer; `claude rm <jobId>` removes it (the transcript stays).
- Model: unchanged (b9 is a general risk, reported, not fixed here: the note of `adopt` names the model passed and the manual command shows it).
- Audit: `stop` with `hostKind:"bg"`, `via:"adopt"`, `how:"claude-stop"`, `jobId`; `adopt` with `from:"bg"`.

## Not done

- The reverse (X1 -> bg): the switch machinery handles `stream-json` <-> `hc` only; `claude --resume <id> --bg` was proven in Round 1, but `BgLauncher` has no resume and the bg record kind needs the observer wired to a resumed id. Separate work.
- b11 items. A real end-to-end adoption through the daemon was not run (the mocks and the gated integration test cover the pieces; see Tests).

## Built (2026-12-06)

- Core: `AdoptCheck.state 'bg'` + `bg {jobId, reason}`, `bgHolds()` (b7 fix, also for `session-held`), `#findBgJob`, `#stopBgJob`; codes `adopt-bg-unlisted` (409), `adopt-bg-stop-failed` (422). No new route: `POST /owned/:id/adopt` is already `sensitive` (PIN) in `commons/routeClasses.ts`; `adopt-kill` on a bg session answers `adopt-kill-not-needed`.
- UI: `adoptViewOf` bg branch (ready / "Adopt anyway" / refusal), done step line, scenarios `adopt-bg` and `adopt-bg-unlisted`.
- Tests: `SessionHost.adopt.test.ts` (10 bg cases), `adoptExternal.test.ts` (3), `adopt.test.ts` (HTTP codes). Integration `SessionHost.adoptBg.integration.test.ts` (`AGENT_MANAGER_INTEGRATION=1`, `AGENT_MANAGER_BG_TRUSTED_DIR`, optional `AGENT_MANAGER_BG_JOB`).

## Not verified [U]

- The full adoption through `SessionHost.adopt` against a real bg session was NOT completed: the integration test reached `adoptCheck` once (after two fixes of the test itself), then its cleanup (`claude rm` of the job) removed the only spare job, and the 2-session cap was spent. The pieces are measured separately (b1 to b8); `adoptCheck`'s `bg` state, `claude stop` through `BgLauncher.stop` and the resume are covered by mocks only in combination.
- b11 items. Bedrock bare-id model (b9) is open for every adoption.
