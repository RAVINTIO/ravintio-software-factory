# Changelog (0000002-durable-workflow-store, 21 DEC 2026)

**Feature:** Durable workflow store
**Version:** 0.2.0
**PR:** [#2](https://github.com/ravintio/ravintio-software-factory/pull/2). The north-star skill sets the link in its post-merge commit.

## What changed

- `src/domain`: a pure work lease rule, `decideLease`, with renewal, expiry, and named rejections.
- `src/application`: the `LeaseStore` port and the `acquireLease` and `releaseLease` use cases.
- `src/adapters`: a new component with `PostgresFindingStore`, `PostgresLeaseStore`, and `migrate`. Every query uses parameters.
- `src/test-support`: `InMemoryLeaseStore` and two store contract suites. The fakes and the PostgreSQL adapters both pass them.
- The `ci` job starts a `postgres:19` service, pinned by digest, and requires the database tests to run.
- ADR-0006 to ADR-0008 and the migration M-002.

## Why

Workers need findings and their history to survive a restart. They also need one owner per finding at a time. This row gives the workflow core a durable store and a work lease before triage and fixer workers land.

## Deviations

- The agent wrote the adapters package scaffold and the CI service inline. The toolchain test guards both.
- The data contract names the migration file that exists, `0001-initial-schema.sql`.

## Validation results

- 581 tests pass in a clean clone with PostgreSQL 16. Mutation scores: domain 100 (break 90), application 95.57 (break 80).
- `pnpm audit`: 0 known vulnerabilities.
- 10 of 11 checks verified by execution against PostgreSQL. The CI database check waits for this PR's run.
- Security review: no open critical or high finding.

## Skipped phases

None
