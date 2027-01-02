# folders

The folder picker of the New session dialog, in the variants of `logic/forms/folderVariants.ts` (tree, columns, smart list, explorer, palette).

- `FolderPicker.tsx` - the picker: chooses the variant and renders it.
- `FolderColumns.tsx` - variant V2, Miller columns.
- `FolderExplorer.tsx` - the explorer variant.
- `FolderPalette.tsx` - the palette variant: typed path with completions.
- `FolderPicker.test.tsx` - tests of the picker and its variants.
- `tree/` - variant V1, the expandable tree.
- `smartlist/` - variant V3, pinned and recent folders with a fuzzy search.
- `lines/` - the status lines and marks shared by the variants.
