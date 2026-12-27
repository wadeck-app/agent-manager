# cells

The cells of the Guardrails tables.

- `SessionCell.tsx` - a session of the plugin's files: its name and a link to the Agents page, else the id.
- `SessionIdCell.tsx` - the session of a denial row: the id prefix (full id in the tooltip) and the name.
- `DecisionCell.tsx` - the decision of a denial row: a "Denied" or "Asked" badge.
- `DetailCell.tsx` - the file the tool touched, or the command, or the reason there is none.
- `RefusedCell.tsx` - the three-way sentence of the refused bypass requests.
- `CategoryList.tsx` - the categories of a session: the first three, then "+K more".
