# src

Pure model of agent-manager (no console, no exit): the Claude Code session registry, liveness, and the launch, reply, remote and transcript sides. The root holds only `index.ts` (the package entry: `package.json` exports `.`, and a subpath per sub-folder; it keeps its export list) and the folders.

- `index.ts` - package entry, re-exports.
- `install/` - CLI bundle record and daemon staleness.
- `config/` - config folder resolution and atomic file replacement.
- `process/` - process liveness and identity proofs.
- `registry/` - Claude Code session registry reader and types.
- `util/` - errors, duration, folder helpers.
- `testing/` - test-only registry fixtures (excluded from the build).
- `folders/` - folder picker paths and launch roots.
- `launch/` - launching and hosting sessions (stream-json, hc, bg, tools), in `streamjson/`, `external/`, `tools/` and `host/`.
- `reply/` - replies to sessions, in sub-folders `transports/`, `hc/`, `message/`, `store/`.
- `remote/` - cross-machine protocol.
- `transcript/` - transcript reader, in sub-folders `read/`, `entries/`, `facts/`, `models/`.
