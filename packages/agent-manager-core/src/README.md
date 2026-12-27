# src

Pure model of agent-manager (no console, no exit): the Claude Code session registry, liveness, and the launch, reply, remote and transcript sides. `index.ts` is the package entry (`package.json` exports `.`, and a subpath per sub-folder); it stays at the root and keeps its export list.

- `index.ts` - package entry, re-exports.
- `pidAlive.ts` - `isPidAlive`.
- `processIdentity.ts` - process-start proof (`procStart`) and kill-target proof.
- `configDir.ts` - config folder resolution.
- `cliBundle.ts` - the CLI bundle record file.
- `daemonVersion.ts` - daemon staleness against the installed build.
- `fsAtomic.ts` - atomic file replacement.
- `testFixtures.ts` - test-only registry fixtures (excluded from the build).
- `*.test.ts` - tests of the file with the same name.
- `registry/` - Claude Code session registry reader and types.
- `util/` - errors, duration, folder helpers.
- `folders/` - folder picker paths and launch roots.
- `launch/` - launching and hosting sessions (stream-json, hc, bg), `launch/host/` the session host.
- `reply/` - replies to sessions and their transports.
- `remote/` - cross-machine protocol.
- `transcript/` - transcript reader.
