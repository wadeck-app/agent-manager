# commands

The CLI commands, one file per group; `commands.ts` assembles them into `COMMANDS` (contract in `../framework/command.ts`).

- `commands.ts` - `COMMANDS`: the list of every command of every group.
- `daemon/` - `start`, `stop`, `status`.
- `cli/` - `cli version`, `update`, `rollback`, `self-check`, `logs`, `register`, `unregister`.
- `reply/` - `reply`, `reply-marker`, `transport`.
- `sessions.ts` - `sessions list`: the sessions of this machine.
- `launchRoots.ts` - `launch-roots show`, `add`, `remove`: folders the web UI may browse.
- `remote.ts` - `remote manifest`: the allow manifest for `machine batch-allow`.
- `launchRoots.test.ts`, `remote.test.ts` - tests of the file with the same name.
