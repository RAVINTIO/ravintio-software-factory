---
title: "Migration proposal: model calls started_at index"
summary: "Adds one index for the spend sum. Additive only."
status: "proposed"
---
# Migration proposal: model calls started_at index

**Feature:** 0000010-operator-identity-and-cost-limits
**Migration:** `src/adapters/migrations/0009-model-calls-started-at.sql`
**Decision:** ADR-0031, decided by the agent because the change is additive

## Change

- Add the index `model_calls_started_at` on `model_calls (started_at)`.

## Impact

- No existing table, column, or constraint changes.
- Rollback: a later migration can drop the index. Dropping an index removes no data.
