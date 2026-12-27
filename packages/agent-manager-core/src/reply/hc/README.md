# hc

Replies and approvals through herdr-core `hc`, and the fake `hc` programs the tests run.

- `hcRunner.ts` - runs the `hc` command (timeouts, child environment, missing-hc fix).
- `hcTerminals.ts` - list of herdr-core terminals, reused for a short TTL by probes.
- `hcTransport.ts` - transport through herdr-core `hc send`.
- `HcApproval.ts` - remote permission decisions (`allow`, `deny`) as `hc keys` sequences.
- `fakeHc.mjs`, `fakeHcKeys.mjs` - test-only fakes of `hc` (found by the tests next to them through `new URL`).
- `*.test.ts` - tests of the file with the same name.
