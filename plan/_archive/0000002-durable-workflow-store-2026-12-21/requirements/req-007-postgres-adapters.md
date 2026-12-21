---
title: "Requirement: REQ-007 - postgres-adapters"
summary: "PostgreSQL adapters for the FindingStore and LeaseStore ports, with migrations, contract tests, and a CI database."
status: "active"
version: "0.2.0"
---
# Requirement: REQ-007 - postgres-adapters

**Feature:** 0000002-durable-workflow-store
**Source:** US-006
**Priority:** must-have

## User Story

As an operator, I keep findings, events, and leases in PostgreSQL, so that a crash loses no committed work.

## Functional Requirements
- `src/adapters` exports `migrate(pool)`, `PostgresFindingStore`, and `PostgresLeaseStore`. Each takes a `pg.Pool`.
- `migrate` applies the SQL files in `src/adapters/migrations/` in name order, inside an advisory lock. It records each file in `schema_migrations` and skips recorded files.
- `PostgresFindingStore.commit` runs one transaction. It writes the finding with a version guard, appends the event, and records the idempotency outcome. Any failure rolls back all three.
- `PostgresLeaseStore.put` and `remove` use one guarded statement each.
- `src/test-support` exports `findingStoreContract` and `leaseStoreContract`. Each suite runs against both the fakes and the PostgreSQL adapters.
- The PostgreSQL suites run when the environment holds `DATABASE_URL`. Each run creates and drops its own schema. With `REQUIRE_DATABASE=1` and no `DATABASE_URL`, a guard test fails.
- The `ci` job starts a `postgres:19` service and sets `DATABASE_URL` and `REQUIRE_DATABASE=1`.

## Acceptance Criteria
- [ ] AC-1: contract suites pass on both stores
  - Given a migrated database and the in-memory fakes
  - When the contract suites run against each store
  - Then every case passes on both
- [ ] AC-2: one winner under concurrency
  - Given a finding at version 1 in PostgreSQL
  - When 10 commits with expected version 1 run at once
  - Then 1 returns `ok`, 9 return `version-conflict`, and the finding has exactly 2 events
- [ ] AC-3: migrations repeat safely and commits stay fast
  - Given an empty schema
  - When `migrate` runs twice and 50 single transitions commit
  - Then both runs exit cleanly and the p95 commit time is under 50 ms

## Dependencies
- REQ-006 for the `LeaseStore` port.
