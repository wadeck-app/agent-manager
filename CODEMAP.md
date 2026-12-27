# CODEMAP

Dictionary concept -> path. Verified entries only; the rest is to be completed by AGENT-107.

## Entry points

| Entry | Path |
|---|---|
| CLI | `packages/agent-manager-cli/src/main.ts` |
| Updater | `packages/agent-manager-cli/src/agent-manager-updater-entry.ts` |
| Bundle build | `packages/agent-manager-cli/ci/scripts/bundle.ts` |
| Core (model) | `packages/agent-manager-core/src/index.ts` |
| app-core module | `packages/app-module-agent-manager` |

## Dictionary

| Concept | Path |
|---|---|
| Arg parsing, command contract, dispatch, help, exit codes, run loop | `packages/agent-manager-cli/src/framework/` |
| CLI commands | `packages/agent-manager-cli/src/commands/` |
| Daemon | `packages/agent-manager-cli/src/daemon/` |
| Self update | `packages/agent-manager-cli/src/updater/` |
| Errors, durations, config dir, pid liveness, process inspector | `packages/agent-manager-cli/src/shared/` |
| App-core registration, module staging, re-registration after update | `packages/agent-manager-cli/src/appmodule/` |
| App-module manifest lookup (stays at src root, depth-sensitive) | `packages/agent-manager-cli/src/appModuleManifest.ts` |
| Own bundle path, bundle record, leftover platform packages, self-checks | `packages/agent-manager-cli/src/install/` |
| Update notice shown at command time | `packages/agent-manager-cli/src/notice/` |
| CLI test harness (excluded from the tsc build) | `packages/agent-manager-cli/src/testing/` |
| Other CLI root files ( version, app-core registration, notices) | to be completed by AGENT-107 |
| Core: errors, duration, folder helpers | `packages/agent-manager-core/src/util/` |
| Core: folders, launch, reply, remote, transcript | `packages/agent-manager-core/src/{folders,launch,reply,remote,transcript}/` (see `src/README.md`) |
| Core: Claude Code session registry (read, parse, types, sessions dir) | `packages/agent-manager-core/src/registry/` |
| Core: pid liveness, process identity and kill proof | `packages/agent-manager-core/src/process/` |
| Core: config dir, atomic file replacement | `packages/agent-manager-core/src/config/` |
| Core: CLI bundle record, daemon staleness | `packages/agent-manager-core/src/install/` |
| Core: registry test fixtures (excluded from the build) | `packages/agent-manager-core/src/testing/` |
| Module routes, pages, UI | to be completed by AGENT-107 |
