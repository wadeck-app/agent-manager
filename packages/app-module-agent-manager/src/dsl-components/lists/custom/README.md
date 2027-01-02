# custom

The custom groups of the Tree and the Custom mode.

- `CustomGroupBlock.tsx` - one block of the Custom list: header, folded state and its agents.
- `CustomGroupSection.tsx` - one custom group of the Tree: header and agents.
- `GroupConfigPanel.tsx` - the settings of a group: rename, agent order, header and body colors.
- `GroupDialog.tsx` - the actions of a group by keyboard: rename, color, move, delete.
- `MoveToGroupDialog.tsx` - the keyboard alternative to dragging an agent into a group.
- `GroupHeaderEnd.tsx` - the end of a group header: settings column and state column.
- `GroupSelectBox.tsx` - the select-all box of a group header, in the selection mode.
- `GroupDot.tsx` - the color of a group as a small round mark.
- `GroupSwatches.tsx` - a radio group of color choices.
- `useCustomDnd.ts` - what the pointer is over and what a drop would do.
- `useGroupDnd.ts` - what is dragged: an agent row or a group header.
- `useGroupKeys.ts` - the keyboard moves of agents and groups, and the focus after the redraw.
- `useGroupKeys.test.tsx` - the keyboard moves.
