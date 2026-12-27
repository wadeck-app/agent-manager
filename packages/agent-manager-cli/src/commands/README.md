# commands

The CLI commands, one file per group; `commands.ts` assembles them into `COMMANDS` (contract in `../framework/command.ts`).

- `commands.ts` - `COMMANDS`: the list of every command of every group.
- `daemon.ts` - `start [--detach]`, `stop`, `status` of the daemon; `REPLACES_PID_ENV` for a daemon that restarts itself.
- `cli.ts` - `cli version`, `cli update`, `cli rollback`, `cli self-check`, `cli logs`; refuses update and rollback on a dev build.
- `appCore.ts` - `cli register`, `cli unregister`: the Agents pages in app-core.
- `sessions.ts` - `sessions list`: the sessions of this machine.
- `reply.ts` - `reply`: sends STDIN text to a session through the reply service.
- `replyMarker.ts` - `reply-marker show`, `reply-marker set`.
- `transport.ts` - `transport list`, `transport set`, `transport unset`: reply transport selection.
- `launchRoots.ts` - `launch-roots show`, `add`, `remove`: folders the web UI may browse.
- `remote.ts` - `remote manifest`: the allow manifest for `machine batch-allow`.
- `*.test.ts` - tests of the file with the same name (`daemon.selfRestart.test.ts` is the self-restart part of `daemon.test.ts`).
