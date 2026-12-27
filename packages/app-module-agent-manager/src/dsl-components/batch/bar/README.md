# bar

The selection mode and the floating popup that says what can be done to the selected sessions.

- `BatchBar.tsx` - the popup content: the count and the actions.
- `BatchPopup.tsx` - the floating popup, bottom centre of the content area.
- `BatchAct.tsx` - one icon button of the popup, with its tooltip and its reason when off.
- `BatchMoveDialog.tsx` - moves the selected sessions into one custom group, or out of it.
- `SelectedBar.tsx` - the bar for the selected rows; nothing while the selection is empty.
- `SelectionEntry.tsx` - the icon toggle that enters and leaves the selection mode.
- `SelectAllBox.tsx` - the Select all / Select none button.
- `SelectionKeys.tsx` - the keyboard handling of the selection (Escape).
- `useBatchSlot.ts` - the anchor of the popup over the log of the open detail.
- `footerClearance.ts` - the overlap of the popup with the list footer, and the distance that keeps it clear.
- `batchBar.test.tsx` - the bar.
- `batchPopup.test.tsx` - the popup.
- `footerClearance.test.ts` - the footer clearance.
- `selectionEntry.test.tsx` - the entry toggle.
