# Test support - interface contract

Import from `@ravintio/test-support`. Each class export implements one application port. `fakeDependencies(overrides)` returns one of each and accepts an `operators` override, and `FIXED_TIME` holds its clock start. `InMemoryFindingStore` also exposes `allEvents()` for assertions.

Each store port has a contract suite, such as `findingStoreContract`, `findingSignalStoreContract`, `triageStoreContract`, `modelCallStoreContract`, `workerStoreContract`, or `securityEventStoreContract`. `modelCallSpendContract` covers `spentSince`. `securityEventLimitContract` covers `countSince`, and `securityEventRetentionContract` covers `pruneBefore`. Each suite takes a name and a `makeStore` function. They define port behaviour as Vitest suites. The in-memory fakes and the adapters both run them. `FakeJourneyRunner` keeps each request in `requests`. `FakeFixWorkspaceFactory` keeps each spec in `prepared` and each workspace in `created`. `FakePullRequestHost` keeps opened pull requests in `opened`.
`RecordingTelemetry` keeps each span in `spans`, each counter call in `counts`, and each histogram call in `records`.
