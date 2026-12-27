# workspace

The Agents page workspace: toolbar, list pane and detail pane side by side, and the state they share.

- `toolbar/` - the slim line at the top: title, selection mode, search, list layout and view options, notices.
- `list/` - the list pane: its column and its footer.
- `state/` - the hooks and the model the workspace keeps: selection, rows, preferences, actions.
- `Workspace.tsx` - the page body: composes the toolbar, the list and the detail pane.
- `WorkspaceProviders.tsx` - the contexts shared by the list, the detail and the dialogs: selection, daemon state, adoption, threads, row look, chat layout.
- `DetailPane.tsx` - the right pane: the open session, or why there is none.
- `workspace.test.tsx` - `useCollapsed`.
- `Workspace.adopt.test.tsx` - the adoption dialog survives the session leaving the list.
- `Workspace.ownedDown.test.tsx` - owned sessions without a daemon.
- `Workspace.remote.test.tsx` - agents of other machines in the lists.
- `Workspace.threadFocus.test.tsx` - the link back from a thread.
- `customGroups.test.tsx` - the custom groups in the workspace.
- `customMode.test.tsx` - the Custom mode in the workspace.
- `newSession.test.tsx` - the New session entry of the toolbar.
