# Adapters - test coverage

`test/test-req-007-postgres-adapters.test.ts` runs the store contract suites against a migrated schema. `test/test-req-012-evidence-stores-adapters.test.ts` runs the evidence contract on a temp folder and the observation contract on PostgreSQL. It also covers the 10-way commit race, repeated migration, rollback on a duplicate idempotency key, and the p95 commit time.

The database suites run when the environment holds `DATABASE_URL`. Each run creates and drops its own schema. In CI, `REQUIRE_DATABASE=1` makes a guard test fail if the database is absent.

This component has no mutation run (ADR-0007). The contract suites and race tests check its behaviour.
