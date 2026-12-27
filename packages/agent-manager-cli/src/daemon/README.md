# daemon

The daemon process behind `start`: the session host behind two loopback servers sharing one bearer token (control port and session host API with SSE).

- `runtime.ts` - the daemon process: hosts the session host behind the control and API servers (`DaemonRuntimeOptions`, `DaemonStatusPayload`).
- `apiServer.ts` - session-host API: JSON over loopback, bearer token on every route, SSE clients capped.
- `daemonClient.ts` - control client of the CLI (`DaemonCommands`, `createControlClient`).
- `daemonPort.ts` - control port (`DEFAULT_DAEMON_PORT` 47930, `AGENT_MANAGER_DAEMON_PORT`).
- `selfUpdate.ts` - the daemon restarts itself after an update when it is safe (D65), with a loop guard.
- `selfRestartConfig.ts` - the `daemonSelfRestart` key of `config.yml`.
- `installedVersionOnDisk.ts` - `installedVersionOnDisk`: version of the installed build, read from the packaged manifest.
- `daemonTestKit.ts` - test-only: starts isolated daemons (`cleanupDaemons`, fake claude), excluded from the build.
- `*.test.ts` - tests of the file with the same name; `adopt`, `apiModels`, `apiServer.bg`, `apiStatus`, `switch` and `runtime.selfRestart` are split by feature of the API and runtime.
