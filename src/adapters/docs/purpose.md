# Adapters - purpose

The adapters component implements the application store ports against PostgreSQL. Workers create a `pg.Pool` and pass it to each adapter.

- `PostgresFindingStore`: one transaction per commit. A version guard stops a stale write, and any failure rolls back the finding, the event, and the idempotency record together.
- `PostgresLeaseStore`: one guarded statement per write. A put succeeds only when the stored token matches the expected token.
- `migrate(pool)`: applies the SQL files in `migrations/` in name order under an advisory lock, and records each file in `schema_migrations`.
