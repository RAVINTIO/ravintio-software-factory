---
title: "Migration proposal: security events"
summary: "Adds one table for durable security events. Additive only."
status: "proposed"
---
# Migration proposal: security events

**Feature:** 0000009-hardening-and-runbooks
**Migration:** `src/adapters/migrations/0008-security-events.sql`
**Decision:** ADR-0029, decided by the agent because the change is additive

## Change

- Add `security_events`: `seq` as an identity primary key, `kind` under a check constraint on the five kinds, `occurred_at`, `correlation_id`, and `event` as `jsonb`.
- Add an index on `occurred_at`.

## Impact

- No existing table, column, or constraint changes.
- Rollback: the table holds no data that another table names, so a later migration can drop it after human approval.
