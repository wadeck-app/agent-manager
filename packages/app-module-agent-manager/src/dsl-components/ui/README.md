# ui

Small parts shared by every page of the module, and the tests that check a UI rule across the whole module.

- `actions/` - a button that runs an action and shows busy, result and time.
- `banner/` - the one banner of stacked messages, folded text, notices panel.
- `marks/` - chips, counts, state icons and colours, group colours.
- `popup/` - dialogs, popovers, floating panels, shortcuts help.
- `CategoryField.tsx` - bypass category field.
- `ChatLayoutChoices.tsx`, `ChatLayoutContext.tsx` - chat layout radio group and its value.
- `PageLink.tsx` - in-app link to another page.
- `TrailSlot.tsx` - shell header slot for tests that mount the whole workspace.
- `UiVariants.tsx` - options of the A/B variants.
- `popupSurface.ts` - the one look of every popup.
- `hooks.ts` - refreshed current time.
- `useCollapsed.ts` - saved collapsed groups.
- `*.test.ts(x)` without a source file - rules checked over the module (icons, native titles, tab buttons, page roots, row tips).
