# Test support - interface contract

Import from `@ravintio/test-support`. Each class export implements one application port. `fakeDependencies(overrides)` returns one of each and accepts an `operators` override, and `FIXED_TIME` holds its clock start. `InMemoryFindingStore` also exposes `allEvents()` for assertions.

Each store port has a contract suite, such as `findingStoreContract`, `findingSignalStoreContract`, `triageStoreContract`, `modelCallStoreContract`, `workerStoreContract`, or `securityEventStoreContract`. `modelCallSpendContract` covers `spentSince`. `securityEventLimitContract` covers `countSince`, and `securityEventRetentionContract` covers `pruneBefore`. Each suite takes a name and a `makeStore` function. They define port behaviour as Vitest suites. The in-memory fakes and the adapters both run them. `FakeJourneyRunner` keeps each request in `requests`. `FakeFixWorkspaceFactory` keeps each spec in `prepared` and each workspace in `created`. `FakePullRequestHost` keeps opened pull requests in `opened`.
`RecordingTelemetry` keeps each span in `spans`, each counter call in `counts`, and each histogram call in `records`.

`faultyDependencies(base, faults)` returns `{ deps, calls }`. Each `Fault` names a `port`, a `method`, an `onCall` number from 1, and an effect of `{ throws }` or `{ returns }`. The fault fires on that call only, and every other call reaches the base port. `calls(port, method)` counts the calls. An unknown target throws `unknown fault target {port}.{method}` (ADR-0037).

`HOSTILE_INPUTS` is frozen. It holds `promptInjections`, `credentials` built from `test-` values, and `forgedRoles`.
