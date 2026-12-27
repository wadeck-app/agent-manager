# status

The one-line status of the open session in the detail header: chips, their data and their tests.

- `chips/` - the chips of the line.
- `model/` - the formatting, the fit of the line and the live status they read.
- `liveTooltip.ts` - test helper: the open dsl-ui tooltip card (`liveTooltip`, `hoverTip`, `focusByKeyboard`, `descriptionOf`), used by tests across the module.
- `statusChips.test.tsx` - the formatting and the chips of the header line.
- `statusLive.test.tsx` - the header following the log poll.
- `costTooltip.test.tsx` - `formatUsd`, `costValue`, `sessionCostLines` and the tooltip of the tokens chip.
- `copyFeedback.test.tsx` - the feedback of a copy button.
