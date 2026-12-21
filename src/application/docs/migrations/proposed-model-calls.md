# Migration proposal: model calls

**Component:** application (data owner, ADR-0004)
**Feature:** 0000006-model-gateway
**Kind:** additive. It creates one table and one index, and drops or renames nothing.
**Decision:** the agent approves it as additive (ADR-0020).

## Tables

| Migration | Table | Key | Columns |
|-----------|-------|-----|---------|
| 0006 | `model_calls` | `id` | `prompt_id`, `prompt_version`, `provider`, `model_id`, `actor_id`, `role`, `correlation_id`, `started_at`, `latency_ms`, `input_digest`, `redactions`, `input_tokens`, `output_tokens`, `estimated_cost_usd`, `outcome`, `reason`, `failure_category`, `output` |

Index: `model_calls_correlation` on `correlation_id` and `started_at`.

## Rollback

The migration creates one table only. Rollback drops it. No production data exists.
