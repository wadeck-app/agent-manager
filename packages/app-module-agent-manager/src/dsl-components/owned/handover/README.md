# handover

Moving a session between hosts and adopting an external one.

- `SwitchAction.tsx` - the hand-over button: Web <-> Terminal, same session id; a busy session lists the reasons first.
- `HandOverIcon.tsx` - the icon of the button.
- `handOverShapes.ts` - the numbers of the icon grid and stroke.
- `ReasonList.tsx` - the reasons of a dialog, the first ones shown and the rest behind "Show N more".
- `AdoptAction.tsx` - the header button of an external session; opens the dialog.
- `AdoptDialog.tsx` - looks at the session first; only its confirm ends the terminal.
- `AdoptProvider.tsx` - hosts the dialog above the detail pane, so it survives the session leaving the list.
- `NotListedAdopt.tsx` - adopts a session that ended but is still on disk.
- `AdoptDialog.test.tsx` - the Adopt button and dialog.
- `HandOverIcon.test.tsx` - the icon.
- `SwitchAction.test.tsx` - the hand-over button.
- `ownedSwitch.test.tsx` - the header when another session is selected.
