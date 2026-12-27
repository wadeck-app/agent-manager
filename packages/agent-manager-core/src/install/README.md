# install

What is installed, as seen from the model: the CLI bundle record and whether the running daemon is the installed build.

- `cliBundle.ts` - `cliBundlePath`, `readCliBundle`, `writeCliBundle`, `CliBundleError`: the `cli-bundle.json` record in the config dir.
- `cliBundle.test.ts` - tests of `cliBundle.ts`.
- `daemonVersion.ts` - `daemonStaleness`, `isDevVersion`, `staleSentence`, `RESTART_ADVICE`.
- `daemonVersion.test.ts` - tests of `daemonVersion.ts`.
