# reply

Sending a reply to a session: the service, its transports (socket, hc, hook stubs), delivery state, audit, uploads, retention. Subpath export `./reply`.

- `index.ts` - public API of the subpath export.
- `replyService.ts` - the reply service (`send`), every dependency injected.
- `replyService.test.ts` - tests of the service.
- `errors.ts` - `ReplyError`, `OutcomeUnknownError`, `NotImplementedError`: message says what happened and what to do; never carries a token.
- `testSupport.ts` - test-only fakes of the socket and registry (excluded from the build); at the root because tests of several folders use it.
- `transports/` - transport contract, socket transport, hook stubs.
- `hc/` - transport, runner, terminals and approvals through herdr-core `hc`, and the fake `hc` programs.
- `message/` - message text, marker, ids, delivery state, settings.
- `store/` - audit, uploads, retention.
