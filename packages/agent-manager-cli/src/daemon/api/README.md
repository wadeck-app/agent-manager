# api

The session host API of the daemon: JSON over loopback, bearer token on every route.

- `apiServer.ts` - `createApiServer` and its routes; `statusOfLaunchError`, `cachedReport`.
- `apiServer.bg.test.ts` - the session API for `bg` sessions, against the fake `claude --bg`.
- `apiStatus.test.ts` - `statusOfLaunchError`.
- `apiModels.test.ts` - `GET /models` and `cachedReport`.
- `adopt.test.ts` - the adoption error codes and the adopt-check, adopt and adopt-kill routes.
- `switch.test.ts` - the switch error codes and `POST /sessions/:id/switch`.
