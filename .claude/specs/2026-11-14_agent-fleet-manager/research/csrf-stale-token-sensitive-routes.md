# Stale CSRF token on PIN-gated writes (AGENT-94)

Measured 2026-12-24, app-core-cli 2026.12.22-497, isolated dev server, module HEAD d34fcac, PIN set in the UI.

## Finding

| # | Fact | Evidence |
|---|---|---|
| c1 | After a module restart, a PIN-gated write with the cached token is refused 403 `csrf-invalid` and the shell fetcher does NOT fetch a new token | Browser requests of "Add bypass": `POST /guardrails/batch/grants` 401, `POST /api/auth/refresh` 200, `GET /api/auth/status` 200, `POST /guardrails/batch/grants` 403. No `GET /csrf` between. The dialog showed the raw refusal |
| c2 | Cause: in the shell fetcher (`Lg` in app-core-cli `dist/public/assets/index.js`) the csrf retry (`403` + `csrf-invalid`) is evaluated once, before the elevation retry (`401 elevation-required` -> PIN -> second send, or `pin-not-set`); the second send is never checked for `csrf-invalid` | Same code read; non-PIN writes recover (AGENT-26, `PUT /reply/transport/default`) |
| c3 | Owner: app-core shell, not this module. Not edited | |

## Module defence

`runAction` (dsl-components/data/http.ts) sends the write once more on `csrf-invalid`: the second call goes through the whole fetcher with the PIN already given, so the first branch refetches the token. A second refusal shows a plain notice and a Reload button (`StaleModuleNotice`). Codes `csrf-invalid` and `csrf-required` travel as a message prefix (`commons/errorMarks.ts`).

## For app-core-owner

Re-run the csrf check after the elevation retry in the same function (`h && ewe(status, data)` after the `elevation-required` and `pin-not-set` branches). The module defence can then stay as a no-op.
