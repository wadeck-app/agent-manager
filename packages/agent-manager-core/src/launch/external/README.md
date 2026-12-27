# external

Launchers of sessions hosted OUTSIDE the daemon: a herdr-core terminal (X3) and the Claude Code supervisor (X2, `claude --bg`).

- `HcLauncher.ts` - X3: starts `claude` in a herdr-core terminal with `hc run --bg`.
- `HcControl.ts` - what the host switch needs of herdr-core: read, type keys into, end and remove a terminal.
- `BgLauncher.ts` - X2: `claude --bg` and the documented commands around it; nothing here is owned.
- `*.test.ts` - tests of the file with the same name, run against the fakes in `../testSupport/`.
