# row

What one agent row draws.

- `HerdrRowBody.tsx` - the content of a row: program icon, name, folder, marks, fixed columns.
- `HerdrProgramIcon.tsx` - the program of the session as an icon.
- `HerdrLightView.tsx` - the state light on the right of a row, in its fixed column.
- `RollupLight.tsx` - the most urgent state of a group, with the marks of the rows.
- `LightNode.tsx` - the light of one state.
- `StateIconTip.tsx` - the state icon with its meaning in a tooltip.
- `ProjectLabel.tsx` - folder in bold, session name muted.
- `RowSecondary.tsx` - what separates the name from its secondary text.
- `RowTip.tsx` - the tooltip of the name: full name, folder, more.
- `SrComma.tsx` - the screen reader text between the name and the secondary text.
- `RowMarks.tsx` - the small markers of a row: host, state, pinned.
- `RemoteMark.tsx` - the machine chip of an agent of another machine.
- `TimeInState.tsx` - the time in state, in the fixed width age column.
- `Highlight.tsx` - the text with the letters of the search words in bold.
- `RowLookContext.tsx` - the look of the state of the rows, for every list.
- `OptionShell.tsx` - the selectable row of every list: role, roving tabindex, selection and focus looks.
- `herdrRowBody.test.tsx` - the width priority of a row.
- `rowEndColumns.test.tsx` - the age column of a row.
