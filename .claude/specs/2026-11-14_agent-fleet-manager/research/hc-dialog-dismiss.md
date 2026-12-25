# hc status of non-permission dialogs (AGENT-101 slice 1, measurement only)

Read-only: `hc ls --json`, `hc get --json -- <addr>` (the call of `hcTerminals.getTerminal`). No `hc read`, no keys, no send. Screen content not read.

## Measured 2026-12-25 [M]

Session e95ccfc1-6802-4136-9b8d-e3dff6a5b86f (registry pid 19224, host hc, owned state `unobserved`).

| Source | Value |
|---|---|
| Registry | `status:"waiting"`, `waitingFor:"dialog open"`, `statusAgeMs` 4877782 (about 81 min), liveness `proc-start` alive |
| `hc ls` | 1 live claude-code terminal with foreground pid 19224: `t15` (`claude.EXE`, cols 200, turn 1) |
| `hc get t15` status | `{app:"claude-code", state:"done"}`; keys: `app`, `state` only |
| `status.kind` | absent |
| `status.msg` | absent (length 0) |
| `status_ms` | 1798191223058 (registry `statusUpdatedAt` 1798191244877: hc is 21.8 s earlier) |

Result: hc does NOT report the registry's "dialog open" as blocked. Registry `waiting` and hc `done` disagree.

`HcApproval.look()` on this session: foreground pid matches, `statusState !== 'blocked'` -> `{kind:'none', status:'done'}`. NOT `unsupported / not-a-permission-dialog` (that needs `blocked` with kind other than `permission`). The page therefore shows no dialog card for it and `decide` would throw `not-blocked`.

## Known about other hc statuses (from research and tests)

| Status | Evidence | Source |
|---|---|---|
| `blocked` + `kind:"permission"` + `msg:"approve Bash: ..."` | measured on a real dialog, `reported:true` | permission-prompt-remote-answer.md |
| `blocked` + `kind:"auth"` ("Not logged in") | measured, appeared after a send | hc-transport.md |
| `blocked` + `kind:"question"` | documented kinds (permission, question, auth); only in unit-test fixtures (`HcControl.test.ts`, `readiness.test.ts`), no live capture | hc-transport.md, tests |
| `done` after a finished turn while registry says `idle` | measured, `hc send --if idle` refused `status_mismatch` | adopt-host-switch.md a19 |
| `working`, `idle`, `done` in `hc ls` | listed | permission-prompt-remote-answer.md |
| Who sets `blocked` (screen detection or Claude hook) | UNKNOWN | permission-prompt-remote-answer.md |

## Unknowns

- What dialog the registry "dialog open" is (kind of dialog, not read), and why hc says `done`.
- Whether any non-permission Claude Code dialog (trust, resume picker, /config, etc.) ever yields `blocked`; zero live captures with kind other than `permission` and `auth`.
- Whether `hc get` lags or ignores dialogs that Claude Code reports as `waiting` (one sample: this session).
- The registry value stayed `waiting` for about 81 min; whether it clears when the dialog is dismissed is not measured.
