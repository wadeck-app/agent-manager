# modes

The list modes of the Agents page.

- `TreeList.tsx` - the agents as a tree: working directories as parents, or flat.
- `FolderNodeRow.tsx` - a working directory of the tree: its header and, when open, its agents.
- `useTreeOpenState.ts` - which nodes of the tree are open, and which open by themselves.
- `GroupsList.tsx` - Herdr-style groups by state: Pinned, Needs you, Done, Working, Idle.
- `InboxList.tsx` - the triage inbox: tabs with counts.
- `CustomList.tsx` - the Custom mode: all live agents inside the user's custom groups.
- `ListScroll.tsx` - the scroll area of a list, re-exported from the fork.
- `customList.test.tsx` - `CustomList`.
