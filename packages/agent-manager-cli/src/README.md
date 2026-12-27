# src

Source of the agent-manager CLI: two entry points at the root, the rest grouped in folders. `appModuleManifest.ts` stays at the root on purpose: its default `baseDir` is its own folder and its source-checkout candidate `baseDir/../../app-module-agent-manager/dist-module` assumes the file sits one level below the package root (src, dist, dist-bundle); inside a sub-folder the default would miss the manifest.

- `main.ts` - CLI entry point.
- `agent-manager-updater-entry.ts` - updater entry point.
- `appModuleManifest.ts` - finds the packaged app-module manifest (`resolveAppModuleManifest`); test beside it.
- `cliBundleRecord.ts` - `recordCliBundle`, records the bundle path in the config dir.
- `ownBundle.ts` - names and paths of the CLI's own bundles.
- `selfChecks.ts` - `selfChecks`, installation self-checks.
- `leftoverPlatformPackage.ts` - warns about leftover platform packages of old installs.
- `noticeGlue.ts` - shows the update notice at command time.
- `updateNotice.ts` - update notice texts.
- `version.ts` - `currentVersion`, `readVersion`.
- `testHelpers.ts` - shared test harness.
- `binShim.test.ts` - test of the generated bin shim.
- `appmodule/` - app-core registration and module staging.
- `commands/` - CLI commands.
- `daemon/` - daemon.
- `framework/` - argument parsing, dispatch, help, run loop.
- `shared/` - errors, durations, config dir, pid liveness, process inspector.
- `updater/` - self update.
- `*.test.ts` - tests of the file with the same name.
