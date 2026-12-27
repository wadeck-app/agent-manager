# toolbar

The line at the top of the workspace and the menus behind it.

- `Toolbar.tsx` - the line: title, selection mode, list layout and view options, notices.
- `MoreMenu.tsx` - the overflow menu of a narrow screen.
- `SearchBox.tsx` - the search box, for every mode (`/` focuses it).
- `useSearchNavigation.ts` - J and K walk the list, Enter opens the first match.
- `ListLayoutMenu.tsx` - the one configuration control of the list, behind one icon.
- `RowLookSection.tsx` - the "Rows" section of the list menu.
- `OptionToggle.tsx` - one on/off view option with its explanation.
- `noticeItems.ts` - the problems of the page, in the order of the notices button.
- `Toolbar.test.tsx` - the notices button.
- `listLayoutMenu.test.tsx` - the list menu.
- `rowLookSection.test.tsx` - the Rows section.
- `chatLayoutSection.test.tsx` - the Chat setting.
