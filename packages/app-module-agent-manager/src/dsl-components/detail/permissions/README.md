# permissions

The Permissions panel of the detail pane (bypasses, rules, blocked commands of one session) and the feed context the whole module reads.

- `grants/` - the bypass list (admin CLI and plugin files), its rows and its data.
- `rules/` - the rules, the blocked commands, the Add bypass dialog and their data.
- `PermissionsPanel.tsx` - the panel: assembles the sections of `grants/` and `rules/`.
- `GuardrailsFeedContext.tsx` - the page sources and the actions (`useFeedActions`, `useGuardrailsFeed`, providers, `wireActions`) read by components across the module.
- `renderWithFeed.tsx` - test helper: `render` and `FeedHost` with a stubbed feed, used by tests across the module.
- `permissions.test.tsx` - the panel.
