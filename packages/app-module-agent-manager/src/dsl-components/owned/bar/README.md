# bar

What the header adds for an owned session: host and state chips, the actions that fit the state, and what the session says.

- `OwnedBar.tsx` - the bar: host, state and actions (Interrupt, Stop, Resume, Forget, mode).
- `OwnedBarDialogs.tsx` - the confirmations of the bar.
- `OwnedChips.tsx` - the host chip, and the tool when it is not Claude Code.
- `OwnedStateChip.tsx` - the state chip, one badge variant per tone.
- `OwnedModeSelect.tsx` - the permission mode select of a live Web session, with the YOLO marker.
- `OwnedNotices.tsx` - what the bar says before any button: interruption, failed hand-over, error, exit.
- `BgAttach.tsx` - how to reach a background session: the `claude attach` command.
- `BgLimits.tsx` - why a background session has no Interrupt.
- `ToolBadge.tsx` - the OpenCode or Codex badge and what the guardrails do not cover.
- `LiveThreads.tsx` - how many live threads a session has, for the Thread dialog.
- `ownedTexts.ts` - the text of a resume: what comes back and what does not.
- `OwnedBar.test.tsx` - the bar.
- `OwnedNotices.test.tsx` - the notices.
- `ownedBadges.test.tsx` - the state chips.
- `endedChip.test.tsx` - the ended chip and its exit record.
- `bgCompact.test.tsx` - a Background session on a narrow screen.
- `narrowDetail.test.tsx` - the detail at 390 px.
