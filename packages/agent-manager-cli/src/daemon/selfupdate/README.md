# selfupdate

The daemon restarts itself after an update when it is safe (D65).

- `selfUpdate.ts` - the restart decision and its loop guard (`fileRestartHistory`).
- `selfRestartConfig.ts` - the `daemonSelfRestart` key of `config.yml`.
- `selfUpdate.test.ts`, `selfRestartConfig.test.ts` - tests of the file with the same name.
