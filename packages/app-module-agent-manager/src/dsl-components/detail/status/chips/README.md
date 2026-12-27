# chips

The chips of the one-line header.

- `ModelChip.tsx` - the current model; an unknown id is shown raw, with a warning.
- `HarnessChip.tsx` - the program and its version in a few characters ("CCv2.1.325").
- `SessionIdChip.tsx` - the short session id and the registry name.
- `RoleChip.tsx` - the role of the session; a broken role file is shown as an error.
- `DurationChip.tsx` - how long the session process has been running.
- `ContextMeter.tsx` - how close the session is to its auto-compact, as a percentage.
- `TokenCounts.tsx` - the tokens of the last API call, and the estimated cost in the tooltip.
- `BypassChips.tsx` - the bypasses of the session and their expiry.
