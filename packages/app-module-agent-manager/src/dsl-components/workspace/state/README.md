# state

What the workspace keeps between renders: rows, selection, preferences and actions.

- `workspaceModel.ts` - the live thread count of each source session.
- `useSessionParam.ts` - the selected session of the address (`?session=`).
- `useSelectionUntouched.ts` - whether the selection is still the one the page opened on.
- `useAnchorFocus.ts` - the message a thread links back to.
- `usePagePrefs.ts` - what the user chose for the page, kept by the browser.
- `usePageShortcuts.ts` - the page keyboard shortcuts and the visible session ids.
- `useOptimisticRows.ts` - local changes to rows trusted for a time before the server data wins.
- `useCustomGroups.ts` - the custom groups of the Tree.
- `useOwnedRows.ts` - the owned sessions as rows.
- `useRemoteAgents.ts` - the agents of other machines, one poll for the lists and the panel.
- `useSessionActions.ts` - the page actions on a session, one call per action at a time.
- `useInFlight.ts` - whether a tracked request is in flight.
- `useInFlight.test.tsx` - the hook.
- `useOwnedRows.test.tsx` - `rowFromOwned`.
- `useSelectionUntouched.test.ts` - the hook.
- `useSessionActions.test.tsx` - one call per action at a time.
