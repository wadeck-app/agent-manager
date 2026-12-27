# testSupport

Test-only fake programs the launch tests run instead of the real ones.

- `fakeClaude.mjs` - fake `claude -p` stream-json (frames measured in research/session-launch-options.md).
- `fakeBgClaude.mjs` - fake `claude --bg`, `agents --json`, `stop`, `respawn`, `rm`, `--version`; the "supervisor" is the `FAKE_BG_STATE` file.
- `fakeHcRun.mjs` - fake herdr-core `hc` for the launcher and terminal control, scripted by `FAKE_HC_SCENARIO`.
- `fakeOutput.mjs` - prints what `hcRunner` must cope with (split characters, big output, hang).
