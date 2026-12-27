# launch

Launching and hosting sessions agent-manager owns or observes: stream-json (X1), hc terminal (X3), `claude --bg` (X2), and the tools OpenCode and Codex. Subpath export `./launch`.

- `index.ts` - public API of the subpath export.
- `types.ts` - `SessionState`, `LifecycleState`, `ImageInput`.
- `errors.ts` - `LaunchError` (same shape as `ReplyError`: code, reason, fix).
- `StreamJsonSession.ts` - X1: `claude -p` stream-json as a child process the daemon owns.
- `streamJsonArgs.ts` - argv of X1, with checks (`assertResumeSessionAt`, `assertPermissionMode`).
- `ndjsonFramer.ts` - `NdjsonFramer`: splits the stream into lines, drops oversize lines.
- `HcLauncher.ts` - X3: starts `claude` in a herdr-core terminal with `hc run --bg`.
- `HcControl.ts` - what the host switch needs of herdr-core: read, type keys into, end and remove a terminal.
- `BgLauncher.ts` - X2: `claude --bg` and the documented commands around it; nothing here is owned.
- `toolArgs.ts` - the launchable tools (`claude`, `opencode`, `codex`) as an enum and their argv, never a program path.
- `toolSessionStores.ts` - read-only readers of the OpenCode and Codex session stores.
- `host/` - the session host (daemon side registry of launched sessions).
- `testSupport/` - test-only fakes of `claude`, `claude --bg` and `hc run`.
- `*.test.ts` - tests of the file with the same name (`threadLaunch.test.ts` covers threads across launchers).
