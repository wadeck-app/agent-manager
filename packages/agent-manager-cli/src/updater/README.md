# updater

The updater bundle `agent-manager-updater.cjs` (entry `../agent-manager-updater-entry.ts`, which must not import the CLI runtime): the background update and `cli update`.

- `runAgentManagerUpdater.ts` - `runAgentManagerUpdater`: the background or `cli update` run, returns the exit code (`PKG_NAME`, `UPDATER_CAPABILITIES`).
- `realDeps.ts` - the real dependencies of the updater (`updaterConfigDir`, `realUpdaterDeps`).
- `selfCheckCommand.ts` - the command that checks a new install (`selfCheckCommand`, `UpdaterSetupError`).
- `outcome.ts` - `describeOutcome`: the three lines `cli update` prints.
- `*.test.ts` - tests of the file with the same name.
