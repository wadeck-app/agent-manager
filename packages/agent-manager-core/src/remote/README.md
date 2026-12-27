# remote

Agents of ANOTHER machine: how they are listed and messaged, today through `machine run`. Subpath export `./remote`.

- `index.ts` - public API of the subpath export.
- `protocol.ts` - documents exchanged between machines (`SESSIONS_LIST_SCHEMA`, `SessionsListPayload`, `RemoteReplyPayload`) and the manifest (`buildManifest`).
- `remoteTransport.ts` - `RemoteTransport` interface and `RemoteError`; the only implementation is `machineRun.ts`.
- `machineRun.ts` - `MachineRunner`: the `machine run` implementation of `RemoteTransport`, with timeouts.
- `peers.ts` - `readRemotePeers`: the user's `remote-peers.json` (nothing is discovered).
- `peerCache.ts` - `createPeerCache`: snapshot per peer, at most one call per `MIN_PEER_INTERVAL_MS`.
- `*.test.ts` - tests of the file with the same name.
