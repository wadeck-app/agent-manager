# registry

Reader of the Claude Code session registry (`~/.claude/sessions`): types, parsing, folder resolution, liveness-aware listing.

- `session.ts` - session types (`Session`, `StatusGroup`, `RegistryResult`, `RegistryError`).
- `parseSession.ts` - `parseSession`, `SessionFormatError`: one registry file to a `Session`.
- `readSessionRegistry.ts` - `readSessionRegistry`, `sortByStatusUpdatedDesc`.
- `sessionsDir.ts` - `SESSIONS_DIR_ENV`, `resolveSessionsDir`.
- `readSessionRegistry.test.ts` - tests of `readSessionRegistry.ts`.
- `helpers.test.ts` - tests of `sessionsDir.ts`, plus `pidAlive` and `util/folder` helpers.
