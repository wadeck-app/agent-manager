# grants

The bypasses of a session: the lists, the rows and the data they read.

- `GrantList.tsx` - bypasses read from the plugin files, read-only.
- `CliGrantList.tsx` - bypasses of this session from the admin CLI, with the countdown clock and revoke.
- `GrantRows.tsx` - the rows of a list, with or without revoke.
- `TableRow.tsx` - one bypass as a table line.
- `GrantShell.tsx` - the `<li>` of a row: test markers and the revoke confirmation.
- `GrantRowParts.tsx` - the cells of a row.
- `grantModel.ts` - what a row shows, whatever its source.
- `useSessionGrants.ts` - the grants of a session (files and admin CLI) and the active bypasses.
- `useSessionGrants.test.tsx` - the hook.
- `cliGrants.test.tsx` - the admin CLI list.
- `grantLayout.test.tsx` - the layout of the rows.
