# dsl-scenarios

Mock backends of the Agents page (app-core Scenarios) for the states that fixtures cannot reach.

- `index.ts` - the scenarios: ids, hints and handlers.
- `data/` - the data of the larger scenarios.
- `pages/` - tests that drive a page on a scenario, and their harness.
- `writes/` - tests of what the mock writes answer.
- `*.test.ts` here - tests of single scenarios.
- `testHttpActionTypes.ts`, `testHttpSourceType.ts` - types of the test requests.
