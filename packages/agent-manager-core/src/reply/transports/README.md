# transports

The transport contract and the transports that are not `hc`.

- `types.ts` - transport contract, priorities (`now`, `next`, `later`), `ReplyMessage`, probe types.
- `socketTransport.ts` - transport over the Claude Code inbox socket (private protocol, never answers; kept open briefly).
- `hookTransports.ts` - interface-complete stubs (`async-rewake`, `hot-wait`, `queue-mod`) that throw `NotImplementedError`.
- `socketTransport.test.ts` - tests of `socketTransport.ts`.
