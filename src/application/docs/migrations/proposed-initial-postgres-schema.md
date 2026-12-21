# Migration proposal: initial PostgreSQL schema

**Component:** application (data owner, ADR-0004)
**Feature:** 0000002-durable-workflow-store
**Kind:** additive. It creates new tables and drops or renames nothing.
**Decision:** the agent approves it as additive (ADR-0006).

## Tables

| Table | Key | Columns |
|-------|-----|---------|
| `findings` | `id` | `state`, `version` (at least 1), `created_at` |
| `transition_events` | `finding_id`, `sequence` | `actor_id`, `role`, `occurred_at`, `correlation_id`, `from_state`, `to_state`, `reason`, `policy_decision`, `evidence_refs` (jsonb), `model` (jsonb, nullable) |
| `idempotency_records` | `key` | `outcome` (jsonb), `recorded_at` |
| `work_leases` | `finding_id` | `holder`, `token`, `acquired_at`, `expires_at` |
| `schema_migrations` | `id` | `applied_at` |

## Rollback

The migration creates tables only. Rollback drops the five tables on a fresh database. No production data exists.
