# Cross-machine agents -- list and message the agents of the other machines (AGENT-87)

Date: 2026-12-23. Status: phase 1 built 2026-12-24 (verbs, client, routes, panel; no browser check), no peer was contacted. Claims marked [V] (read/run locally) or [U] (unverified).

## Conclusion

Recommend option B: agent-manager gets two small read/write CLI verbs (`sessions list --json`, `reply`), prints ONE manifest (`agent-manager remote manifest`), and a "remote" client calls them through `machine run <peer> --`. The list is pulled on demand and cached, never pushed. When MACH-171 lands, only the transport under that client changes. MACH-171 does not cover this on its own (below).

## Facts

| Fact | Status |
|---|---|
| Network (`machine list`): yoga6 (this, admin), midgard2 (offline 22 h), thinkcentre (alias box), mac-m2, pc-wfollonier | [V] |
| `machine run <peer> -- <cmd>` runs ONE allowed command; no allow entry = held (default wait 10 m) or refused with `--no-wait`; `--stdin` up to 512 KiB, needs `--stdin text\|json` + chars rule on the entry | [V] help |
| `run` wakes an unreachable peer when Wake-on-LAN is configured (`--wake` / `--no-wake`); `machine wake <peer>` wakes explicitly (60 s cooldown applies to run, not to wake) | [V] help |
| `machine batch-allow <peer> --manifest <file\|-> [--check\|--status\|--withdraw <id>] [--ttl] [--wait]`: whole set in ONE request, 50 entries, 64 KiB, idempotent per caller+manifest; grants nothing; the owner signs once with `machine admin allow-set`; exit codes 4-8 for partial, denied, expired, withdrawn, none | [V] help |
| Tools already print a manifest: `<tool> remote manifest \| machine batch-allow <peer> --manifest - --check`; `flow remote <machine> <cmd>` wraps `machine run` with a grammar | [V] flow help; task, queue wrappers [U] (`task remote` is not a command on this machine, `queue remote` printed no usage in a non-TTY) |
| Manifest entry shape: `{"id","text","why","times"}`; typed values `<id:name>`, `<p:hexid(8)>`; command aliases `<@name>` proposed in a top-level `aliases` key | [V] help |
| pc-wfollonier is policy mode local: the owner must approve on that machine (MACH-168, MACH-161) | task text |
| `machine allowed <peer>` knows nothing about a peer whose policy was not signed here | [V] |
| agent-manager has no CLI verb that lists sessions or sends a message: `transport set` "sends nothing"; the list and the send live in the module routes (`/sessions`, `replyRoutes.ts`) and in `createReplyService` (`send({sessionId,text,priority,id,origin})`) | [V] code |
| The reply service already dedupes by `id`, rate-limits 6 per 60 s per session, tags `origin` (default `web`), picks the transport per session | [V] code |
| `MACHINE_CALLER_ID` (sender identity on the target) | [U] named in MACH-171, not found in `machine run --help`; confirm the exact variable and where the target exposes it |

## What the list shows and how it is fetched

- Row = same fields as the local table (name, state, folder, last activity, liveness) plus a `machine` column; the name is displayed `<machine>/<agent>`.
- Source per peer: `machine run <peer> --no-wait --no-wake -- agent-manager sessions list --json` (new verb, read-only, reads the registry via the existing `readSessionRegistry`; no transcript, no cwd secrets beyond what the table shows).
- Pull on demand (page open, manual refresh, 30 s while the page is visible), peers in parallel, 5 s timeout each; never a push, no replication, no store. Rationale: the data is a view of someone else's live state, a stale copy is worse than a marked gap.
- Per-peer status chip next to the machine name: `ok` (age of the data), `offline`, `asleep (wake?)`, `not allowed (ask)`, `old version`, `error: <cause>`. Rows of a failed peer keep the last answer greyed with its age (marked stale), never silently removed (P-2).
- `--no-wake --no-wait` on the background refresh: a poll must not wake a machine nor hold a request for 10 min; the user triggers wake and allow explicitly.

## How a message reaches a remote agent

1. UI calls the local daemon: `POST /remote/<machine>/sessions/<id>/reply {text, id}` (PIN-gated, sensitive route like every write route).
2. The daemon runs `machine run <peer> --stdin - --wait 30s -- agent-manager reply --session <id> --id <msgId> --origin remote:<this-machine>` with the text on stdin (data, never in argv or logs).
3. The peer's new `agent-manager reply` verb calls the SAME `createReplyService.send` as the web route: same transports, same dedupe by `id`, same rate limit, same delivery record. Nothing is re-implemented.
4. The verb returns the delivery record as JSON (`sent`, transport, `deliveredAs`); delivery confirmation from the remote transcript is not available locally, so the UI shows `sent to <machine>` and the polled state afterwards, never `confirmed` on its own evidence (as for hc, see `reply-transports.md`).
- Retry reuses the same `id`: no double send.
- Text only in phase 1; images (path-based) need a file on the peer: out of the first slice [U on how, e.g. stdin json with base64 in the verb].
- Not offered remotely in phase 1: launch, fork, stop, permission answers, hand over. Read + reply only.

## Allow entries as ONE manifest per machine

`agent-manager remote manifest` prints one manifest, sent with `machine batch-allow <peer> --manifest - --ttl 7d --why "agent-manager: list and reply"`; the user approves once per machine (app-core machine page, `machine admin allow-set`; on pc-wfollonier also the local step).

| id | text | stdin | times |
|---|---|---|---|
| sessions-list | `agent-manager sessions list --json` | none | unlimited |
| reply | `agent-manager reply --session <s:uuid> --id <i:uuid> --origin <o:name>` | text, chars printable + newlines, max 64k | unlimited |
| version | `agent-manager -v` | none | unlimited |

- Two or three entries only, typed values keep it to one signature whatever the session id.
- A command alias `<@agent-manager>` proposed in the manifest `aliases` key avoids pinning the install path (Windows vs Linux vs mac paths differ per target) [U: alias grammar read in help, not tried].
- The admin may sign a narrower set; the UI then shows per-entry state (`machine batch-allow --status` answers per entry), and the chip says which verb is missing.
- The manifest is generated by the same code on both sides, so a peer older than the verbs answers `old version` and nothing half-works.

## Offline and asleep peers

| State | Behaviour |
|---|---|
| Online | normal |
| Offline, no wake MAC | chip `offline, last contact N h ago` (from `machine list`), rows stale, send refused with the cause |
| Asleep, wake configured | chip `asleep`; button "Wake" = `machine wake <peer>`; a user-initiated send may use `run --wake` (user said sleepers are woken by `machine run`) and shows the wake progress; background refresh never wakes |
| Reachable, command not allowed | chip `not allowed`: one button "Ask for the set" = `batch-allow` of the manifest, then shows `--status` per entry |
| Send fails mid-way | message kept as `undelivered` with the retry button (same `id`); no queue-and-forward in phase 1 (a message to a sleeping agent delivered hours later is surprising, and sessions end) |

## Naming `<machine>/<agent>`

- Machine part = the name from `machine list` (rename-able via `machine admin rename`), not the alias; the stable key underneath is the machine UUID (`33fb1c98...`), so a rename never breaks pins, seen markers or groups. Local agents show no prefix by default, option "prefix local too" for symmetry.
- Agent part = the session name as today; collisions are impossible with the prefix. A remote id in module state is `<machineUuid>:<sessionId>`; pins, groups and seen markers per remote agent work through that key.
- Characters: machine names are slug-like; `/` cannot occur in them [U: confirm `machine` name rules].

## Options

| Option | How | Pros | Cons |
|---|---|---|---|
| A. Private mechanism | agent-manager daemons talk to each other over their own port | no dependence on machine | new auth, discovery, wake, offline logic; duplicates machine; not allowed by the "single entry point" decision |
| B. `machine run` + manifest (recommended) | verbs on the peer, `remote` client, one manifest | reuses signing, wake, allow sets, audit; same pattern as `flow remote`; works today | one process spawn per call (latency, [U] measure it); poll not push; needs agent-manager >= the verb version on each peer |
| C. Wait for MACH-171 distributed mode | list/messages ride the base mechanism | fan-out, wake, offline store for free | blocked on a design not decided; its semantics are replication, ours is a live remote view and a directed message |
| D. Replicate the registry to every machine | each machine pushes its sessions | list is instant, works offline (stale) | replication of live state, conflicts moot but staleness and secret spread (T-03 widens); unneeded |

## Does MACH-171 cover it?

Partly, not enough to wait. MACH-171 (backlog, design) = base facilities in `machine` (fan-out, wake, dedupe by origin id, offline store, sender identity, set approval) plus a per-tool wrapper plugin; replication semantics stay in the wrapper.

- Covered when it lands: fan-out to all peers (our list poll), duplicate-free delivery (our `id`), store-and-forward (our refused phase-2 queue), batch approval (already shipped as `batch-allow`), sender identity (`origin`).
- Not covered: our list is a read of live state (request/response, not replication); a reply is directed to one peer, not broadcast.
- Therefore B now behind a small `RemoteTransport` interface (`list(peer)`, `reply(peer, ...)`); when MACH-171 ships, the agent-manager wrapper swaps the `machine run` calls for the base mechanism, the verbs and the manifest stay. Nothing built twice because the only new code is the two verbs (needed under either) and the thin client.
- Action: comment on MACH-171 that agent-manager is a consumer with a request/response need (parallel read with per-peer timeout, directed message) so the base API includes it.

## Threat-model row proposal (T-36 is taken by the image route, so the row is T-37; T-33 and T-34 reserved)

Added to `threat-model.md` as T-37 (AGENT-87). Text:

| T-37 | Spoofing/Tampering/Info disclosure/EoP/DoS | PROPOSED, nothing implemented (AGENT-87, `research/cross-machine-agents.md`): the list of the agents of the other machines and a reply to one of them through `machine run`. Assets: the keyboard-equivalent authority of a remote session (a reply is a typed user message there), the remote session list (names, folders). (a) a compromised or revoked peer sends replies to every agent of a machine: mitigated by the allow entry being the only door (two verbs, typed values, `--times`/`--ttl` on the set), signed by the owner, revocation by `machine admin revoke`; (b) the sender is forged: the target takes the identity from the signed `machine` request, never from the `--origin` text, which is a label only [U: caller id variable]; (c) the stdin text spreads secrets: text goes by stdin, never argv or logs, size capped, audit keeps size and SHA-256 [V help]; (d) list disclosure: `sessions list` returns only the table fields, no transcript; the remote view is shown only after the allow set was signed; (e) a flood: the remote reply goes through the same rate limit (6 per 60 s per session) and dedupe by `id` on the target; the background poll never wakes nor holds a request (`--no-wake --no-wait`), 30 s minimum, one in flight per peer; (f) a stale list taken as live: every peer chip shows its age, stale rows are greyed; (g) PIN gate: the remote reply route is `sensitive` (`routeClasses.ts`), the list is not. Residual: a remote session in bypassPermissions obeys a reply from any peer that holds the entry (accepted, same as a local reply T-01/T-30); the registry liveness of a peer is only as good as its own `procStart` check. | Open (design only) | AGENT-87 |

## Decisions for the user

1. Option B now (recommended) vs wait for MACH-171.
2. Scope of phase 1: list + text reply only (recommended), or also launch/fork/permission answers remotely.
3. Entries sent by the UI on user click only (recommended) or the daemon may ask the set at first contact.
4. Wake: user-initiated send may wake a sleeper (recommended), background refresh never.
5. Prefix: always `<machine>/<agent>` for remote, none for local (recommended), or also prefix local.
6. Unreachable peer on send: fail with retry (recommended) vs store-and-forward.

## Not verified

- `MACHINE_CALLER_ID` name and where a target reads it; machine name character rules.
- `task remote` / `queue remote` wrapper form on this machine (the `flow remote` help was read; `task remote` is not a command here, `queue remote` printed nothing).
- Typed value syntax in the manifest for `uuid` and `name` families, command-alias use, stdin rule for newlines: read in help, not exercised (`--check` not run either).
- Latency of `machine run` per call, behaviour of 4 peers in parallel; whether peers run an agent-manager that has the verbs (none do yet).
- Peer-side policy on thinkcentre, mac-m2, midgard2 (`machine allowed` has no record), pc-wfollonier local-mode step.

## Built 2026-12-24 (phase 1, backend)

Decisions 1-6 taken as recommended. Code: `agent-manager-core/src/remote` (protocol, `RemoteTransport`, `machine run` client, peer cache, `remote-peers.json`), CLI `sessions list`, `reply`, `remote manifest`, module `backend/remoteRoutes.ts`. Every test uses a fake runner/transport; `machine` was only read with `--help`.

Read in `machine help run`, `machine help exit-codes`, `machine help batch-allow`, `machine admin allow --help` [V help, never run]:

- `run --json` prints ONE document per call: type result | refused | error, stable `code` (refused:not-allowed, refused:input-not-allowed, refused:deny-listed, refused:cannot-be-allowed, unreachable, timeout, denied, target-too-old, unknown-machine, failed...), `exitCode` of the remote command, `stdout`, `stderr`, `timedOut`. The client maps these codes, not text.
- `run` exit: the remote exit code; its own failures are 255. `--wait` minimum is 10 s. `--stdin -` needs the entry to declare stdin.
- stdin rule: families joined by `+`, `utf8-text` stands alone; NUL, tab, CR and other control characters are always refused. The client turns CRLF into LF and refuses the rest with the code point.
- `batch-allow`: exit 0 = target answered (not allowed), 3 unknown machine, 255 unreachable or too old, 4-8 only with `--wait`. `--check` is offline.
- On Windows `machine` is an npm shim (`machine.cmd`) that cannot be spawned without a shell: the client runs the `machine.js` next to it with node, or `AGENT_MANAGER_MACHINE_BIN`.

Found while building:

- The reply service's rate limit is in memory; a one-shot `reply` process restarts it. The verb counts the 6 per 60 s from the audit file instead (a retry of a sent id skips it). Not atomic across concurrent calls.
- The audit does not record `origin`; it is a label passed to the transport only.
- Threat id T-36 is already used by the image read route (code and `transcript-images.md`, no row in the model): the row is T-37.
- The manifest uses `--json` in the reply entry text (`agent-manager reply --json ...`) so the answer is machine-readable.
- Peers are listed by the user in `<config dir>/remote-peers.json` (`{ "peers": ["mac-m2"] }`), not discovered: the JSON of `machine list` was not read.

Still [U]: the key of the stdin rule in a manifest entry (`stdin: {format, chars, max}` is a guess: run `agent-manager remote manifest | machine batch-allow <peer> --manifest - --check`, offline, and fix `buildManifest` on an error), the `<s:uuid>` / `<o:name>` type names, `MACHINE_CALLER_ID`, latency (the list timeout is 10 s, the design said 5 s), a real peer.

UI (2026-12-24): section "Other machines" under the list of the Agents page (`dsl-components/remote`), collapsed; per machine a chip (ok with a counting age, checking, asleep, not allowed, old version, error), the fix text, rows `<machine>/<agent>` (stale rows kept, marked "(last answer)"), a small remote reply box (the local composer is tied to the pending and draft stores and the transport picker; a failed send keeps its message id, Retry resends it), Wake and Ask for the set (clicks only), the two manifest commands. Page actions `readRemotePeers`, `sendRemoteReply`, `wakeRemotePeer`, `askRemoteSet`. Scenarios `remote-asleep`, `remote-stale`, `remote-not-allowed`, `remote-send-fail`, `remote-other-states`, `remote-unconfigured`.

Missing: the check in a browser (`app-core-cli dev` keeps its data in `<module-dir>/.app-core-dev`, which holds the user's dev data and is in use by a server on this machine: no isolated run was started), remote agents in the Tree/Groups/Inbox lists (only the panel shows them), the log of a remote agent, pins, marks and groups of remote agents, the A/B dock variants, a reply to a daemon-hosted session that has no registry entry.

## Built 2026-12-24 (phase 2a, AGENT-92: remote agents in the lists)

Remote agents are rows of Tree, Groups and Inbox (not Custom: it arranges this machine's agents in user groups; they stay in the panel). The page makes them from the last peer answer (`remote/remoteRows.ts`), as `SessionRowDto` with `remote` set; no route sends that field. One poll (`useRemotePeers` in the Workspace) feeds the lists and the panel.

- Id `<machine>:<session>` (a colon marks a remote id; a local id is a UUID). Name `<machine>/<agent>`, plug chip (warning clock when stale), stale rows faded.
- Read-only: no menu, drag, tick, pin, flag, group, seen marker, stop, hand over, log. Grey controls say why (`REMOTE_READ_ONLY_REASON`, `REMOTE_LOG_REASON`). The selection provider drops any id the page does not list as local.
- Opening a row writes nothing here or there and makes no request. Detail (`RemoteDetail`): facts from the last answer, "Last answer N min ago", the existing reply box (sends the original machine and session spelling).
- Tree folders of a machine are keyed `<machine>:<folder>` and name the machine.
- A remote id in the address that no machine lists: warning, never an Adopt offer.

Not verified: clock skew between machines (the "In this state" age uses the peer's `statusUpdatedAt`); a real peer. Phase 2b (remote log) and everything MACH-171 replaces are untouched.
