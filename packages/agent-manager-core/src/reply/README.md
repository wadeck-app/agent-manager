# reply

Sending a reply to a session: the service, its transports (socket, hc, hook stubs), delivery state, audit, uploads, retention. Subpath export `./reply`.

- `index.ts` - public API of the subpath export.
- `types.ts` - transport contract, priorities (`now`, `next`, `later`).
- `errors.ts` - `ReplyError`, `OutcomeUnknownError`, `NotImplementedError`: message says what happened and what to do; never carries a token.
- `replyService.ts` - the reply service (`send`), every dependency injected.
- `socketTransport.ts` - transport over the Claude Code inbox socket (private protocol, never answers; kept open briefly).
- `hcTransport.ts` - transport through herdr-core `hc send`.
- `hcRunner.ts` - runs the `hc` command (timeouts, child environment, missing-hc fix).
- `hcTerminals.ts` - list of herdr-core terminals, reused for a short TTL by probes.
- `HcApproval.ts` - remote permission decisions (`allow`, `deny`) as `hc keys` sequences.
- `hookTransports.ts` - interface-complete stubs (`async-rewake`, `hot-wait`, `queue-mod`) that throw `NotImplementedError`.
- `compose.ts` - final message text: origin marker, user text, image lines (`MAX_TEXT_CHARS`).
- `replyMarker.ts` - origin marker mode (`none`, `short`, `full`) and its setting.
- `messageIds.ts` - `wireMsgId`: UUID-shaped `msg_id` derived from a message id.
- `deliveryState.ts` - delivery states (`queued`, `sent`, `confirmed`, ...) and their records.
- `config.ts` - delivery settings read from `config.yml` (durations), defaults.
- `audit.ts` - audit records of web replies and their reader.
- `uploads.ts` - image uploads: size cap, extension detection, `saveUpload`.
- `retention.ts` - purge of uploads, audit and history (90 days, 200 MB per category).
- `fsTypes.ts` - `ReplyFs`, the part of `node:fs/promises` the reply side uses, so tests can replace it.
- `testSupport.ts` - test-only fakes of the socket and registry (excluded from the build).
- `fakeHc.mjs`, `fakeHcKeys.mjs` - test-only fakes of `hc`.
- `*.test.ts` - tests of the file with the same name (`transportSwitching`, `replyMarkerDelivery` span several files).
