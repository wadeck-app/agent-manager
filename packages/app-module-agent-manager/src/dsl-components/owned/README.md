# owned

Sessions launched from agent-manager (owned) and the adoption of external ones: the header bar, permission requests, hand-over, adoption, past sessions.

- `bar/` - the owned bar of the header: host, state, actions, notices.
- `handover/` - the Web <-> Terminal hand-over and the adoption of an external session.
- `older/` - the Resume a past session dialog.
- `permission/` - the permission requests of a session and their cards.
- `session/` - the hooks that read and drive one owned session.
- `DaemonState.tsx` - whether the daemon is known to be down, read by every action that needs it.
- `testActions.ts` - test helper: the runners of every `$actions` and `$queries` of the Agents page, built from `sessions-page.yaml`.
- `testFetch.ts` - test helper: the folder routes of a machine with nothing to browse, for the New session dialog tests.
