# read

Finding and reading transcript files: location, byte windows, incremental tailing, sub-agent files.

- `transcriptPath.ts` - transcript location (`PROJECTS_DIR_ENV`, `projectSlug`, `resolveProjectsDir`, `transcriptPath`).
- `windows.ts` - byte-window reads (`readTail`, `pageBackwards`, `readRange`).
- `lines.ts` - tailer state and line limits (`createTailerState`, `cloneState`, `skippableType`).
- `tailer.ts` - `TranscriptTailer`: incremental reader by byte offset, all state in the returned `TailerState`.
- `hasEntry.ts` - `transcriptHasUuid`: streams the file to find an entry uuid.
- `subagents.ts` - `listSubagents` of a session.
- `*.test.ts` - tests of the file with the same name; `uuid.test.ts` covers entry uuids through the tailer.
