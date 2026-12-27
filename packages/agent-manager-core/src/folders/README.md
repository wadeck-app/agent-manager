# folders

Folders the web UI may browse to pick the folder of a new session: path checks and the launch-roots setting in `config.yml`. Subpath export `./folders`.

- `index.ts` - public API of the subpath export.
- `errors.ts` - `FolderError`: message says what happened and what to do, `reason` and `fix` apart for a UI.
- `paths.ts` - absolute-path checks (`checkAbsolutePath`, `MAX_PATH_CHARS`) and path comparison (`isInside`, `parentOf`, `pathKey`, `isFilesystemRoot`).
- `launchRoots.ts` - read, add and remove the `launchRoots` block of `config.yml`.
- `folders.test.ts` - tests of the folder side.
