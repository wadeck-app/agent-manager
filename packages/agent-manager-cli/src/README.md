# src

Source of the agent-manager CLI: two entry points at the root, the rest grouped in folders. `appModuleManifest.ts` stays at the root on purpose: its default `baseDir` is its own folder and its source-checkout candidate `baseDir/../../app-module-agent-manager/dist-module` assumes the file sits one level below the package root (src, dist, dist-bundle); inside a sub-folder the default would miss the manifest.

- `main.ts` - CLI entry point.
- `agent-manager-updater-entry.ts` - updater entry point.
- `appModuleManifest.ts` - finds the packaged app-module manifest (`resolveAppModuleManifest`); test beside it.
- `notice/` - update notice texts and their display at command time.
- `version.ts` - `currentVersion`, `readVersion`.
- `binShim.test.ts` - test of the generated bin shim; stays at the root because its `REPO_ROOT` is relative to its location.
- `install/` - own bundle path and record, leftover packages, self-checks.
- `appmodule/` - app-core registration and module staging.
- `commands/` - CLI commands; `daemon/`, `cli/` and `reply/` group them, `commands.ts` lists them.
- `daemon/` - the daemon process, control client and port; `api/` is its session host API, `selfupdate/` its self restart.
- `framework/` - argument parsing, dispatch, help, run loop.
- `testing/` - shared test harness.
- `shared/` - errors, durations, config dir, pid liveness, process inspector.
- `updater/` - self update.
- `*.test.ts` - tests of the file with the same name.
