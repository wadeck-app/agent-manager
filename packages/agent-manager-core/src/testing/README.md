# testing

Test support for core, excluded from the tsc build (`tsconfig.json` `exclude`: `src/**/testFixtures.ts`). `reply/testSupport.ts` and `transcript/testFixtures.ts` stay beside their tests.

- `testFixtures.ts` - registry fixtures: `registryEntry`, `makeRegistryDir`, `removeDir`, `deadPid`.
