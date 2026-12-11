# Background tasks of a Claude Code session (2026-12-11)

Question (user): can the module list the background tasks an agent started, like it lists sub-agents?

## Facts seen on this machine

| Source | What it gives |
|---|---|
| Transcript, `Bash` with `run_in_background: true` or `Monitor` | the start; the result carries `toolUseResult.backgroundTaskId` (`toolMeta.ts`) |
| Transcript, user entry `<task-notification>` (`origin.kind` task-notification) | the end (`inFlight.ts` already reads both for the adopt readiness) |
| `%LOCALAPPDATA%/Temp/claude/<hash>/<sessionId>/tasks/<taskId>.output` | the output of each task; a finished `queue wait` ends with `[exited with code N]` |
| `~/.claude/tasks/<sessionId>/` | todo store (only `.lock`, `.highwatermark`), not background tasks |

## Not established

- The `<hash>` of the temp folder is not derivable from the project folder name (`8c1d21dee6e89f95` here); a scan of `Temp/claude/*/<sessionId>/tasks` finds it.
- No pid or state file was found: "still running" cannot be proved, only "no end seen". The UI must say "not seen finished", never "running".
- Whether Claude Code exposes a live task state elsewhere (settings, socket) is unchecked.

## Plan (todo #236)

List tasks from the transcript (start without matching `task-notification` = not seen finished), with the output file tail when found. No live claim.
