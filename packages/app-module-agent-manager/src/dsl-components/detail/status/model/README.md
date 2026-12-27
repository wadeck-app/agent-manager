# model

The data behind the header chips.

- `format.ts` - number and time text (`formatTokens`, `formatSpan`, `contextTone`, `clockTime`, `formatUsd`).
- `harness.ts` - short codes of the programs a session can run under (`harnessChip`); `harness.test.ts` tests it.
- `costText.ts` - cost text and lines (`costValue`, `sessionCostLines`, `unpricedList`).
- `lineFit.ts` - which chips of the line fit and what the "+N" tooltip says; `lineFit.test.ts` tests it.
- `useItemFit.ts` - measures the chips on the real row for `lineFit.ts`.
- `useSessionStatus.ts` - the single source of the status of the open session: the log poll when there is one, else the session row.
