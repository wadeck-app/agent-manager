# Task nudger: what the queue and task contracts give us (#209, D66)

Date: 2026-12-06. Read-only study of `C:/Workspace_Tooling/queue` and `C:/Workspace_Tooling/task`. Nothing implemented; the user has not decided to build it.
Marks: [V] read in the source or doc named, UNVERIFIED = not measured or not found.

## The event: `onTaskCreated` [V task `docs/claude/queue-events.md`]

| Field | Rule |
|---|---|
| `taskId`, `status`, `description` (full text), `parentId`, `type`, `labels` | event specific; undefined fields are absent |
| `taskProjectName`, `taskProjectPath` | on every task event; `taskProjectPath` = main path of the project = queue cwd |
| `taskProjectId` | only when the project is registered |
| virtual project (no path) | no `taskProjectPath` key; the event is undelivered by task (`dropped`), so we never see it |

Fired once per creation (`new`, `POST /tasks`). A change made on GitHub itself fires nothing (R7): a github-strategy project can have open tasks we never hear of.

## How a queue subscriber reaches us [V queue `docs/subscribers.md`, `HttpTransport.ts`, `CliTransport.ts`]

| Type | What is sent | Fit |
|---|---|---|
| `cli` | envelope `{id, timestamp, event, payload, meta}` as one JSON line on stdin; `{{ payload.taskId }}` placeholders in arguments (no shell, one argument each; a whole-argument value starting with `-` or `@` fails permanently, so write `--task-id={{ payload.taskId }}`) | usable: the command reads the port and the token itself |
| `http` | POST of the whole envelope, static `headers`, no placeholder documented for url or headers, 3xx never followed | not usable as is: our API port is chosen by the OS at each daemon start (`apiPort`, runtime.ts), and the bearer token would be pasted into `subscribers.yml` |
| `action` | `agent-wake` (emits `agent.message` to a session or `project:<folder>`), `emit`, `remote`; no HTTP call to a daemon | not a way to call us; also not the tool when the target has no `w-agent-wake` mod |

Decision for the design (not built): a `cli` subscriber on `onTaskCreated`, e.g. `agent-manager nudge --project-path={{ payload.taskProjectPath }} --task-id={{ payload.taskId }}`. The command finds the daemon (control port file, `apiPort` of `GET /version`), reads `<config folder>/health_token` and calls the daemon. No secret in `subscribers.yml`. No such command and no CLI client of the API server exist today (only the module has one: `app-module-agent-manager/src/backend/daemon/daemonApi.ts`).

## Delivery semantics we may rely on [V `subscribers.md`, `AsyncDispatcher.ts`, `CliTransport.ts`]

| Point | Fact |
|---|---|
| Guarantee | at-least-once (WAL): a retry, `queue dlq replay` or a daemon restart can run the command again for the same event |
| Success | exit code 0. Any other exit code is a failed try |
| Retries | `retries` default 5 (first try included), `timeout` 30 s per try, `backoff` exponential 1, 2, 4, 8, 16 min; then DLQ (visible: `queue dlq`) |
| Dedupe key from queue | envelope `id` (= `meta.eventId`, first push id, same across retries and replays), but a `cli` template cannot read it (`{{ id }}` is for actions); it is on stdin only |
| Dedupe key we use | `(normalised taskProjectPath, taskId)`: both are `cli` placeholders. UNVERIFIED: whether a task id can be reused after a delete or exists in two projects, hence the composite key |
| Auth | none: queue does not authenticate to the subscriber; the caller (our CLI) holds no secret but reads the same-user `health_token` file (threat T-12 residual: any same-user process can) |
| Program lookup | the queue daemon resolves `agent-manager` on ITS `PATH` (npm shim run through node). UNVERIFIED on this machine for the queue daemon's PATH |
| Event order and timing | `on*` runs in the background, after the task is saved; no ordering between two tasks |

Consequence for result codes: exit 0 for sent, deduped, or a send the daemon retries itself; non-zero for no session, ambiguous session, daemon unreachable (queue then retries up to 5 times over about 31 min, then DLQ).

## What the agent-manager side already has [V code]

| Need | Present | Gap |
|---|---|---|
| Sessions by cwd, idle/busy | `readSessionRegistry` (`cwd`, `statusGroup`, liveness `procStart` on Windows) | no path normaliser shared with the registry; Windows case-insensitive compare to write |
| Send with delivery states, rate limit 6 per 60 s per session, same id never sends twice | core `createReplyService` (`reply/replyService.ts`) | the daemon has no ReplyService; the module builds one with the `owned` transport that calls the daemon (`ownedTransport.ts`); the daemon would need its own direct owned transport |
| Transports | `socket` (any live session with `messagingSocketPath`), `hc` (terminal), `owned` (stream-json child of the daemon) | a session with none of them: visible refusal (`transport-unavailable`) |
| Daemon endpoint with bearer token, loopback, Host and Origin checks | `apiServer.ts` | no `/nudge` route; no persisted dedupe store |
| Periodic reconcile | none | no cheap safe signal: "open tasks exist" would mean running `task list` per project from the daemon (a process spawn per project per period, and a dependency on the task CLI). Recommendation: do NOT build it; the nudge is a hint and the agent's own `task list --json --actionable` is the level-triggered look |

## Bypass-mode sessions [V `reply-transports.md` lines 32-33]

Observed on Claude Code 2.1.319: a bypass-permissions session with no `crossSessionInbound` value holds a socket message even with the right token, and delivers it with `accept`. User settings hold `"accept"` today. UNVERIFIED for 2.1.325 and later, and for this nudge text. The `hc` and `owned` transports type the text as the user (`deliveredAs: typed`), so they do not depend on that setting but carry the authority of the user (T-07).

## Open items before any build

- The user's go (D66 says built here; #209 waits for the decision).
- UNVERIFIED: `agent-manager` on the PATH of the queue daemon (task-owner: the three tools share the npm global prefix (C:/App/nodejs), so it resolves if the daemon has the user PATH; the daemon environment itself is not checked, queue-owner knows); the 2.1.325+ behaviour of a bypass session.
- Answered by task-owner (2026-12-06, reported, not measured here): local task ids are 8 random base-36 characters, unique within a project, a deleted id is not reserved (reuse needs a random collision, about 1e-12); github and gitlab ids are issue numbers, never reused. The key `(taskProjectPath, taskId)` is sufficient; a moved project costs one extra nudge.
- Never exercised end to end: queue subscriber to CLI to daemon to session. Everything would first be tested with fakes.
