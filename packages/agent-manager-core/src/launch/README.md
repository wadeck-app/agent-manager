# launch

Launching and hosting sessions agent-manager owns or observes: stream-json (X1), hc terminal (X3), `claude --bg` (X2), and the tools OpenCode and Codex. Subpath export `./launch`.

- `index.ts` - public API of the subpath export.
- `errors.ts` - `LaunchError` (same shape as `ReplyError`: code, reason, fix).
- `streamjson/` - X1: the owned stream-json session, its argv and framing.
- `external/` - X3 and X2: launchers of hc terminals and `claude --bg`.
- `tools/` - OpenCode and Codex: allow-list and session stores.
- `host/` - the session host (daemon side registry of launched sessions).
- `testSupport/` - test-only fakes of `claude`, `claude --bg` and `hc run`; tests in `streamjson/`, `external/` and `host/` find them through `new URL`.
