# tools

The other tools the New session dialog can launch (OpenCode, Codex): the allow-list and their session stores.

- `toolArgs.ts` - the launchable tools (`claude`, `opencode`, `codex`) as an enum and their argv, never a program path.
- `toolSessionStores.ts` - read-only readers of the OpenCode and Codex session stores.
- `*.test.ts` - tests of the file with the same name.
