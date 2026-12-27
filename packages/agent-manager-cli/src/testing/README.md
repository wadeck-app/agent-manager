# testing

Test support for the CLI, excluded from the tsc build (`tsconfig.json` `exclude`).

- `testHelpers.ts` - `Harness`, `makeHarness`, `isolatedCliEnv`, `removeTempDir`: run the CLI in an isolated environment.
