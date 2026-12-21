# Migration proposal: observations

**Component:** application (data owner, ADR-0004)
**Feature:** 0000004-browser-evidence-capture
**Kind:** additive. It creates one table and one index, and drops or renames nothing.
**Decision:** the agent approves it as additive (ADR-0014).

## Tables

| Table | Key | Columns |
|-------|-----|---------|
| `observations` | `id` | `selection_id`, `entry_id`, `viewport`, `browser`, `catalogue_version`, `start_url`, `outcome`, `started_at`, `finished_at`, `environment` (jsonb), `evidence` (jsonb), `artefacts` (jsonb), `redactions`, `dropped` (jsonb), `correlation_id` |

Index: `observations_recent` on `started_at` descending.

## Rollback

The migration creates one table and one index. Rollback drops both. No production data exists.
