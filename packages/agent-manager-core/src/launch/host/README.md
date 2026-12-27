# host

The session host: registry of the sessions agent-manager launched and what can be done to them. It lives in the daemon.

- `index.ts` - public API, re-exported by `launch/index.ts`.
- `SessionHost.ts` - `SessionHost`: launch, resume, send, interrupt, permission decisions, stop, forget, `switchHost`, `adopt`, polling of bg and tool sessions; caps on live sessions, threads and records.
- `types.ts` - `HostKind` (`stream-json`, `hc`, `bg`), `PersistedStatus`, `OwnedSessionRecord`, `OwnedState`, switch and exit records.
- `validation.ts` - checks every API body before anything runs (`MAX_IMAGES`, `MAX_NAME_CHARS`, `MAX_QUOTE_CHARS`).
- `stateFile.ts` - `owned-sessions.json` in the config dir: versioned, so a restart can list and resume sessions.
- `leftovers.ts` - `findLeftovers`, `describeLeftover`: `claude` children a crashed daemon left alive.
- `EventLog.ts` - `EventLog`: ring of the last events, live subscribers, replay after an id.
- `hostAudit.ts` - append-only audit of actions on owned sessions (`owned-<date>.ndjson`), metadata only.
- `claudeVersion.ts` - `readClaudeVersion`: `claude --version` of the program the daemon will start.
- `trust.ts` - `checkFolderTrust`: is a folder trusted by Claude Code (the hc host stops on the trust dialog otherwise).
- `toolLink.ts` - lazy link of an OpenCode or Codex terminal to the session that tool wrote.
- `*.test.ts` - tests of the file with the same name; `SessionHost.*.test.ts` split by feature (adopt, adoptBg, bg, restartBlockers, review, switch, thread, tool).
