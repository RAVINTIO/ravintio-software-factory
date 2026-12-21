# Test support - interface contract

Import from `@ravintio/test-support`. Each class export implements one application port. `fakeDependencies()` returns one of each, and `FIXED_TIME` holds its clock start. `InMemoryFindingStore` also exposes `allEvents()` for assertions.

`findingStoreContract(name, makeStore)` and `leaseStoreContract(name, makeStore)` define port behaviour as Vitest suites. The in-memory fakes and the PostgreSQL adapters both run them.
