# Adapters - test coverage

`test/test-req-007-postgres-adapters.test.ts` runs the store contract suites against a migrated schema. `test/test-req-012-evidence-stores-adapters.test.ts` runs the evidence contract on a temp folder and the observation contract on PostgreSQL. `test/test-req-016-signal-store-postgres.test.ts` and `test/test-req-017-triage-store-postgres.test.ts` run the signal and triage contracts, and check migrations 0004 and 0005. `test/test-req-020-model-call-store-postgres.test.ts` runs the model call contract and checks migration 0006. The suites also cover the 10-way commit race, the 10-way register race, repeated migration, rollback on a duplicate idempotency key, and the p95 commit time.

The database suites run when the environment holds `DATABASE_URL`. Each run creates and drops its own schema. In CI, `REQUIRE_DATABASE=1` makes a guard test fail if the database is absent.

This component has no mutation run (ADR-0007). The contract suites and race tests check its behaviour.

`test/test-req-027-worker-store-postgres.test.ts` runs the worker store contract on PostgreSQL.

`test/test-req-032-security-event-store-postgres.test.ts` runs the security event store contract and checks migration 0008. The worker store contract also covers checkpoint pruning.
