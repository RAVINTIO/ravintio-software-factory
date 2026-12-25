# Adapters - interface contract

Import from `@ravintio/adapters`. Each PostgreSQL export takes a `pg.Pool`. A change to the directory file needs a new load.

| Export | Contract |
|--------|----------|
| `migrate(pool)` | Resolves once every migration file has a row in `schema_migrations`. A second call changes nothing |
| `PostgresFindingStore` | Implements `FindingStore` from `@ravintio/application` |
| `PostgresLeaseStore` | Implements `LeaseStore` from `@ravintio/application` |
| `PostgresCoverageSelectionStore` | Implements `CoverageSelectionStore` from `@ravintio/application` |
| `PostgresObservationStore` | Implements `ObservationStore` from `@ravintio/application` |
| `PostgresFindingSignalStore` | Implements `FindingSignalStore` from `@ravintio/application` |
| `PostgresTriageStore` | Implements `TriageStore` from `@ravintio/application` |
| `PostgresModelCallStore` | Implements `ModelCallStore` from `@ravintio/application` |
| `PostgresWorkerStore` | Implements `WorkerStore` from `@ravintio/application` |
| `PostgresSecurityEventStore` | Implements `SecurityEventStore` from `@ravintio/application` |
| `FileEvidenceStore(rootDir)` | Implements `EvidenceStore` with one file per digest in `rootDir` |
| `loadOperatorDirectory(path)` | Resolves to an `OperatorDirectory`. An invalid file rejects with `invalid operator directory:` and each problem. A missing file rejects with the read error |

The contract suites in `@ravintio/test-support` define the port behaviour. Both the fakes and these adapters pass them.
