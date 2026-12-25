# Adapters - purpose

The adapters component implements the application store ports against PostgreSQL. It also provides file-based evidence storage and the operator directory. Workers create a `pg.Pool` and pass it to each adapter.

- `PostgresFindingStore`: one transaction per commit. A version guard stops a stale write, and any failure rolls back the finding, the event, and the idempotency record together.
- `PostgresLeaseStore`: one guarded statement per write. A put succeeds when the stored token matches the expected token. A put with `null` succeeds only when no row exists.
- `PostgresCoverageSelectionStore`: appends each selection. `latest` reads the newest row of each combination with `DISTINCT ON`.
- `PostgresObservationStore`: appends each observation. `recent` reads by start time, newest first.
- `PostgresFindingSignalStore`: one row for each finding. A second row for the same finding fails on the primary key.
- `PostgresTriageStore`: `register` runs in one transaction under an advisory lock on the key. It inserts the key and the sighting with `ON CONFLICT DO NOTHING`, then reads the primary and the count. Decisions list by time, then by sequence.
- `PostgresModelCallStore`: appends each model call. It reads the cost back as a number and lists the calls of a correlation id by start time, then by id. `spentSince` sums the cost estimates from a start time.
- `PostgresWorkerStore`: `applyControl` writes the state and its event in one transaction, guarded by the version. It orders events and checkpoints by sequence. `pruneCheckpoints` is one `DELETE` with a recursive query that keeps replay chains.
- `PostgresSecurityEventStore`: appends each event as `jsonb` with its subject. `countSince` counts a subject's events from a time, and `pruneBefore` is one `DELETE`. `recent` reads by sequence, newest first, and a limit below 1 gives none.
- `FileEvidenceStore`: writes each artefact once under its SHA-256 digest. It checks the digest before it builds a path.
- `loadOperatorDirectory`: reads the operator directory file once and answers `isOperator` from the parsed ids. It never writes the file.
- `migrate(pool)`: in one transaction under an advisory lock, applies each unrecorded SQL file in `migrations/` in name order. It records each file in `schema_migrations`.
