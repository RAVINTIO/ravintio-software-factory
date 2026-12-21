# Migration proposal: coverage selections

**Component:** application (data owner, ADR-0004)
**Feature:** 0000003-coverage-catalogue
**Kind:** additive. It creates one table and one index, and drops or renames nothing.
**Decision:** the agent approves it as additive (ADR-0011).

## Tables

| Table | Key | Columns |
|-------|-----|---------|
| `coverage_selections` | `id` | `entry_id`, `viewport`, `browser`, `catalogue_version` (integer), `score` (integer), `rationale` (jsonb), `correlation_id`, `selected_at` |

Index: `coverage_selections_latest` on `entry_id`, `viewport`, `browser`, and `selected_at` descending.

## Rollback

The migration creates one table and one index. Rollback drops both. No production data exists.
