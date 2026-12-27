# fields

The fields and the form state shared by the launch dialogs.

- `useLaunchForm.ts` - the state of the New session dialog: remembered preferences, folder and name (kept in the address too), model list, folder check.
- `HostChoices.tsx` - "How it runs": one radio per host.
- `ToolFields.tsx` - the tool, then its model and permission mode (or sandbox) fields.
- `ModelModeOptions.tsx` - the options of a select, plus the current value when the list does not know it.
- `YoloWarning.tsx` - the visible warning while YOLO (`bypassPermissions`) is the chosen permission mode.
