# Folder trust: does Claude Code honour a trusted ancestor? (2026-12-06)

Result: YES. An interactive `claude` in a folder under a trusted ancestor shows no trust dialog, even when an intermediate folder has its own entry with `hasTrustDialogAccepted: false`. Measured with Claude Code 2.1.337 on Windows, no prompt sent (no model call).

## `~/.claude.json` (read only)

- Keys are `projects["C:/Workspace_Tooling/_temp"]`: drive letter upper case, forward slashes, no trailing slash.
- `C:/Workspace_Tooling`: `hasTrustDialogAccepted: true`.
- `C:/Workspace_Tooling/_temp`: entry exists, `hasTrustDialogAccepted: false`, `lastGracefulShutdown: true`, `lastDuration` 89 s. An interactive claude was opened there by the user: it wrote an entry but never asked, so the user could NEVER make the old check pass (the dialog that writes `true` never appears).
- `C:/Users/Wadeck` (ancestor of %TEMP%): entry with `hasTrustDialogAccepted: false`. No entry for `C:/`, `C:/Users`.

## Experiments (`hc run --json --bg --no-parent --no-notify --name <n> --cwd <dir> claude`, as HcLauncher; `hc read` after 8 s; `hc kill` then `hc rm` of my terminal)

| Folder | Ancestors | Screen after 8 s |
|---|---|---|
| `C:/Workspace_Tooling/_temp/am-trust-probe-11111` (new, empty) | `_temp` false, `C:/Workspace_Tooling` true | normal prompt (`> `, status line, "auto mode on"); NO dialog |
| `C:/Users/Wadeck/AppData/Local/Temp/am-trust-probe-23397` (new, empty) | none trusted | "Accessing workspace ... Quick safety check: Is this a project you created or one you trust? ... > No, exit / Yes, I trust this folder" |

Side effect: the first run wrote `projects["C:/Workspace_Tooling/_temp/am-trust-probe-11111"]` with `hasTrustDialogAccepted: false` (an entry with false is not a refusal).

## Rule

Trusted when ANY ancestor entry (or the folder's own) is `true`, whatever an intermediate `false` says. Not measured: a trusted ancestor with a nearer entry that is `true`-then-revoked, other Claude Code versions, symlinks/junctions.

## Temp leftovers

- Folder `C:/Workspace_Tooling/_temp/am-trust-probe-11111` (remove).
- Folder `C:/Users/Wadeck/AppData/Local/Temp/am-trust-probe-23397` (remove).
- Two `~/.claude.json` entries for these folders (user config, not touched).
- Terminals t2n and t2p were killed and removed.
