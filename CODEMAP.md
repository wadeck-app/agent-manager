# CODEMAP

Dictionary concept -> path. Package paths: `cli` = `packages/agent-manager-cli/src`, `core` = `packages/agent-manager-core/src`. `mod` = `packages/app-module-agent-manager/src`, mapped in section Module: only the folders reorganised so far are listed, the rest is to be completed by AGENT-107. Each folder has a README with one line per file.

## Entry points

| Entry | Path |
|---|---|
| CLI | `cli/main.ts` |
| Updater | `cli/agent-manager-updater-entry.ts` |
| Bundle build | `packages/agent-manager-cli/ci/scripts/bundle.ts` |
| Core package (exports `.`, and `./folders`, `./launch`, `./reply`, `./remote`, `./transcript`, `./models`) | `core/index.ts` and the `index.ts` of each folder |
| app-core module | `packages/app-module-agent-manager` |

## CLI

| Concept | Path |
|---|---|
| Argument parsing, `Command` contract, dispatch, help, exit codes, run loop (`run`) | `cli/framework/` |
| Commands: `start`, `stop`, `status` | `cli/commands/daemon/daemon.ts` |
| Commands: `cli version`, `update`, `rollback`, `self-check`, `logs` | `cli/commands/cli/cli.ts` |
| Commands: `cli register`, `cli unregister` | `cli/commands/cli/appCore.ts` |
| Commands: `reply`, `reply-marker`, `transport` | `cli/commands/reply/` |
| Commands: `sessions list`, `launch-roots`, `remote manifest` | `cli/commands/` (`sessions.ts`, `launchRoots.ts`, `remote.ts`; list in `commands.ts`) |
| Daemon process, control client, control port | `cli/daemon/` |
| Session host API of the daemon | `cli/daemon/api/` |
| Daemon self restart after an update (D65) | `cli/daemon/selfupdate/` |
| Self update (updater bundle) | `cli/updater/` |
| App-core registration, module staging, re-registration after update | `cli/appmodule/` |
| App-module manifest lookup (stays at the src root: depth-sensitive default `baseDir`) | `cli/appModuleManifest.ts` |
| Own bundle path, bundle record, leftover platform packages, self-checks | `cli/install/` |
| Update notice at command time | `cli/notice/` |
| Errors (`CliError`, `UsageError`), durations, config dir, pid liveness, process inspector | `cli/shared/` |
| Version of the running CLI (`currentVersion`) | `cli/version.ts` |
| Test harness (`makeHarness`, isolated env), excluded from the build | `cli/testing/` |
| Bin shim test (stays at the src root: `REPO_ROOT` is relative to it) | `cli/binShim.test.ts` |

## Core

| Concept | Path |
|---|---|
| Claude Code session registry: read, parse, `Session` types, sessions dir | `core/registry/` |
| Pid liveness (`isPidAlive`), process-start proof, kill-target proof | `core/process/` |
| Config dir resolution, atomic file replacement | `core/config/` |
| CLI bundle record (`cli-bundle.json`), daemon staleness | `core/install/` |
| Errors (`getErrorMessage`), durations, folder helpers | `core/util/` |
| Launch: stream-json session X1 | `core/launch/streamjson/` |
| Launch: hc terminal X3 and `claude --bg` X2 | `core/launch/external/` |
| Launch: OpenCode and Codex allow-list and stores | `core/launch/tools/` |
| Session host (`SessionHost`), `owned-sessions.json`, event log, host audit | `core/launch/host/` |
| Reply service, errors | `core/reply/` |
| Reply transports: contract, socket, hook stubs | `core/reply/transports/` |
| Reply through herdr-core `hc`: transport, runner, terminals, approvals | `core/reply/hc/` |
| Reply message: text, marker, ids, delivery state, settings | `core/reply/message/` |
| Reply storage: audit, uploads, retention | `core/reply/store/` |
| Remote (other machines): protocol, peers, `machine run` | `core/remote/` |
| Transcript: locate and tail files (`TranscriptTailer`) | `core/transcript/read/` |
| Transcript: normalised entries, text, harness tags, web replies | `core/transcript/entries/` |
| Transcript: activity, in-flight work, adopt readiness, resume facts | `core/transcript/facts/` |
| Transcript: model ids, usage, provider, prices (`./models` export) | `core/transcript/models/` |
| Launch roots and folder path checks | `core/folders/` |
| Registry test fixtures, excluded from the build (the reply and transcript ones stay in their folders) | `core/testing/` |

## Module

| Concept | Path |
|---|---|
| Folder picker of the New session dialog (variants tree, columns, smart list, explorer, palette) | `mod/dsl-components/folders/` (`tree/`, `smartlist/`, `lines/`) |
| Guardrails page: sections, table cells, chip of a list row | `mod/dsl-components/guardrails/` (`sections/`, `cells/`) |
| Launch dialogs (New session, Fork, Thread), their fields, daemon-not-running notice | `mod/dsl-components/launch/` (`fields/`, `daemon/`) |
| Header status line of the open session: chips, formats, fit, live status | `mod/dsl-components/detail/status/` (`chips/`, `model/`) |
| Permissions panel of the detail pane: bypasses, rules, blocked commands, feed context | `mod/dsl-components/detail/permissions/` (`grants/`, `rules/`) |
| Detail pane header: name, state, actions, liveness and blocked chips | `mod/dsl-components/detail/header/` |
| Batch actions on a selection: popup and selection mode, Add / Remove bypass, send | `mod/dsl-components/batch/` (`bar/`, `bypass/`, `send/`) |
| Owned sessions: header bar, hand-over and adoption, past sessions, permission requests | `mod/dsl-components/owned/` (`bar/`, `handover/`, `older/`, `permission/`, `session/`) |
| Agents page workspace: toolbar and menus, list pane, page state hooks, detail pane | `mod/dsl-components/workspace/` (`toolbar/`, `list/`, `state/`) |
| Reply box: draft, attached images, transport, send and delivery | `mod/dsl-components/detail/composer/` (`images/`, `transport/`, `send/`, `draft/`) |
| Lists of agents: Tree, Groups, Inbox, Custom modes, rows, row actions, custom groups, sub-agent rows | `mod/dsl-components/lists/` (`modes/`, `custom/`, `row/`, `rowactions/`, `subagents/`) |
| Shared UI parts: dialogs, popovers, banner, notices, chips, state marks, pending button | `mod/dsl-components/ui/` (`popup/`, `banner/`, `marks/`, `actions/`) |
| Pure rules of the pages (no React): dialog forms, list order and grouping, log marks, address state | `mod/dsl-components/logic/` (`forms/`, `list/`, `log/`, `urls/`) |
| Mock-data scenarios of the Agents page and their tests | `mod/dsl-scenarios/` (`data/`, `pages/`, `writes/`) |
| Conversation log of a session: viewer, rows, sub-agents, tool calls, sent messages, threads | `mod/dsl-components/detail/log/` (`rows/`, `frame/`, `body/`, `filters/`, `tools/`, `send/`, `thread/`, `subagents/`) |
