# shared

Small helpers used across the CLI, daemon and updater, with no dependency on any of them.

- `errors.ts` - `UsageError`, `CliError`, `DaemonUnreachableError`, `getErrorMessage`.
- `duration.ts` - re-export of `parseDuration` and `DurationError` from agent-manager-core.
- `configDir.ts` - re-export of `CONFIG_DIR_ENV` and `defaultConfigDir` from agent-manager-core.
- `pidAlive.ts` - `isPidAlive`, process liveness check.
- `processInspector.ts` - `processInspector` and `useProcessInspector`, the process-start inspector.
- `*.test.ts` - tests of the file with the same name.
