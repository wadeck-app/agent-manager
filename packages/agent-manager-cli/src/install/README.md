# install

How the CLI knows its own installation: its bundle path, the record other tools read, leftovers of old installs, and self-checks. `ownBundle.ts` passes its own file URL to `resolveOwnBundlePath`; bundled, esbuild rewrites it to the bundle, so the folder does not matter.

- `ownBundle.ts` - bundle names, package name, `ownBundlePath`.
- `cliBundleRecord.ts` - `recordCliBundle`, writes the node and bundle path record in the config dir.
- `leftoverPlatformPackage.ts` - `leftoverWarnings`, `ownScopeDir`: warns about platform packages left by old installs.
- `selfChecks.ts` - `selfChecks`, installation self-checks.
- `*.test.ts` - tests of the file with the same name.
