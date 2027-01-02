# lists

The lists of agents: the three modes, the rows they draw, and the custom groups.

- `modes/` - the list modes (Tree, Groups, Inbox, Custom) and what they share.
- `custom/` - custom groups: blocks, dialogs, drag and drop, keyboard.
- `row/` - what one row draws: body, state light, labels, marks, time.
- `rowactions/` - the actions of a row: checkbox, "..." button, menu.
- `subagents/` - the sub-agent rows of an expanded session.
- `common.ts` - what every list mode receives (`ListProps`, `RowActionsApi`).
- `selection.tsx` - what a row, a group header and the toolbar need to select sessions.
- `EmptyNote.tsx` - the message of an empty list or an empty filter, with what the user can do.
- `lists.test.tsx` - Groups, Inbox and Tree.
- `customGroups.test.tsx` - the Tree with custom groups.
- `groupBoxColumn.test.tsx` - the group checkbox is the first item of its header.
- `rowAxes.test.tsx` - a row is one non-wrapping line.
- `rowSecondary.test.tsx` - the folder text of the Tree rows.
- `selection.test.tsx` - selecting sessions in the list.
- `subagentsOption.test.tsx` - Tree keyboard with the sub-agents option on.
