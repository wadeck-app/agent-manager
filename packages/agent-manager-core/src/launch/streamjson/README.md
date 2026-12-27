# streamjson

X1: an OWNED Claude Code session, `claude -p` in stream-json as a child process of the daemon.

- `StreamJsonSession.ts` - the session: frames in and out, state, interrupt, permission requests.
- `streamJsonArgs.ts` - argv of X1, with checks (`assertResumeSessionAt`, `assertPermissionMode`).
- `ndjsonFramer.ts` - `NdjsonFramer`: splits the stream into lines, drops oversize lines.
- `types.ts` - `SessionState`, `LifecycleState`, `ImageInput`.
- `StreamJsonSession.test.ts`, `ndjsonFramer.test.ts` - tests of the file with the same name.
- `threadLaunch.test.ts` - tests of threads (`--resume-session-at`) through `StreamJsonSession` and the fake claude.
