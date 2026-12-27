# guardrails

The Guardrails page (`/guardrails`): what the plugin blocked, refused or ignored, and the rules behind it.

- `sections/` - the sections of the page.
- `cells/` - the cells of its tables.
- `GuardrailChip.tsx` - the small "blocked by a guardrail" mark of a list row.
- `denialColumns.tsx` - the columns of the denial timeline (`denialColumns`, `DenialTableRow`).
- `useGuardrails.ts` - the runners that read the denial timeline (`useDenials`, `DenialReads`).
- `Empty.tsx` - what an empty section says, with the reason.
- `ShowMoreToggle.tsx` - the "Show N more" toggle of a long list (`PAGE_ROWS`, `CELL_CATEGORIES`).
- `guardrails.test.tsx` - tests of the sections.
