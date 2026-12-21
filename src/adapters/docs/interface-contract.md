# Adapters - interface contract

Import from `@ravintio/adapters`. Each export takes a `pg.Pool`.

| Export | Contract |
|--------|----------|
| `migrate(pool)` | Resolves once every migration file has a row in `schema_migrations`. A second call changes nothing |
| `PostgresFindingStore` | Implements `FindingStore` from `@ravintio/application` |
| `PostgresLeaseStore` | Implements `LeaseStore` from `@ravintio/application` |
| `PostgresCoverageSelectionStore` | Implements `CoverageSelectionStore` from `@ravintio/application` |

The contract suites in `@ravintio/test-support` define the port behaviour. Both the fakes and these adapters pass them.
