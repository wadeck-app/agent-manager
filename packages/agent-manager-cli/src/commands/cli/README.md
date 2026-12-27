# cli

The `cli` group: management of the installed CLI and of its app-core registration.

- `cli.ts` - `cli version`, `cli update`, `cli rollback`, `cli self-check`, `cli logs`; refuses update and rollback on a dev build.
- `appCore.ts` - `cli register`, `cli unregister`: the Agents pages in app-core.
- `appCore.test.ts` - tests of `appCore.ts`.
