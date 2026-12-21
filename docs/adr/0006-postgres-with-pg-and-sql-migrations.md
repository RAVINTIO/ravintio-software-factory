---
title: "ADR 0006: PostgreSQL through pg with plain SQL migrations"
summary: "The adapters talk to PostgreSQL through pg with parameterised SQL and apply numbered SQL files under an advisory lock."
status: "proposed"
component: "adapters"
version: "0.2.0"
---
# ADR-0006 - PostgreSQL through pg with plain SQL migrations

**Feature:** 0000002-durable-workflow-store
**Component:** adapters
**Decided by:** agent
**Date:** 2026-12-21T08:55:50Z

## Context

The north star names PostgreSQL for durable workflow state. The adapters need transactions, row guards, and a repeatable schema setup.

## Decision

- Use `pg` 8.23.1 with parameterised queries and no ORM.
- Keep each schema change in a numbered SQL file in `src/adapters/migrations/`.
- `migrate(pool)` takes `pg_advisory_xact_lock` in one transaction, applies unrecorded files in name order, and records each in `schema_migrations`.
- CI runs `postgres:19`, the newest tag on Docker Hub. The SQL also runs on PostgreSQL 16 for local work.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Drizzle or Prisma | Typed schema | Extra layer over a few tables, own migration tool | The version guard and locks read more clearly in SQL |
| postgres.js | Fast, tagged templates | Smaller ecosystem than pg | pg is the reference driver |
| A migration library | Ready-made | Another dependency for one small loop | A 30-line function covers it |

## Consequences

**Positive:**
- Every query is visible and reviewable in one place.

**Negative:**
- Row types need hand-written mapping code.

**Risks:**
- A hand-written mapper may drift from the data contract. The contract suites catch drift.
