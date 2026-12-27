# process

Is a pid alive, and is it the process we think it is.

- `pidAlive.ts` - `isPidAlive`.
- `processIdentity.ts` - process-start proof (`procStart`) and kill-target proof: `createProcessInspector`, `judgeIdentity`, `applyIdentity`, `proveKillTarget`, `terminateProcess`.
- `processIdentity.test.ts` - tests of `processIdentity.ts`.
