# Adapters - purpose

The adapters component implements the application store ports against PostgreSQL. Workers create a `pg.Pool` and pass it to each adapter.

- `PostgresFindingStore`: one transaction per commit. A version guard stops a stale write, and any failure rolls back the finding, the event, and the idempotency record together.
- `PostgresLeaseStore`: one guarded statement per write. A put succeeds when the stored token matches the expected token. A put with `null` succeeds only when no row exists.
- `PostgresCoverageSelectionStore`: appends each selection. `latest` reads the newest row of each combination with `DISTINCT ON`.
- `PostgresObservationStore`: appends each observation. `recent` reads by start time, newest first.
- `FileEvidenceStore`: writes each artefact once under its SHA-256 digest. It checks the digest before it builds a path.
- `migrate(pool)`: in one transaction under an advisory lock, applies each unrecorded SQL file in `migrations/` in name order. It records each file in `schema_migrations`.
