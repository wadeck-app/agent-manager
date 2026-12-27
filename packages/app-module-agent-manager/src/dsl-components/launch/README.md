# launch

The dialogs that start a session: New session, Fork and Thread, and the New session dialog kept in the address.

- `NewSessionDialog.tsx` - the New session dialog.
- `LaunchUrlDialog.tsx` - the New session dialog while the address says so (`?new=1`), reopened by a reload or a pasted link.
- `ForkDialog.tsx` - the fork of an agent.
- `ThreadDialog.tsx` - a thread from a message.
- `NewSessionDialog.test.tsx`, `NewSessionDialog.form.test.tsx`, `ForkDialog.test.tsx`, `ThreadDialog.test.tsx` - tests of the dialog with the same name; `.form` covers the form fields of the New session dialog.
- `fields/` - the fields and the form state the dialogs share.
- `daemon/` - what a dialog shows when the daemon is not running.
