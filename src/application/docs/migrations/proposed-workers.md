# Migration proposal: workers

**Component:** application (data owner, ADR-0004)
**Feature:** 0000008-operations-and-observability
**Kind:** additive. It creates three tables and two indexes, and drops or renames nothing.
**Decision:** the agent approves it as additive (ADR-0026).

## Tables

| Migration | Table | Key | Columns |
|-----------|-------|-----|---------|
| 0007 | `worker_controls` | `worker_id` | `state`, `version`, `updated_at` |
| 0007 | `worker_control_events` | `id` | `seq`, `worker_id`, `command`, `from_state`, `to_state`, `actor_id`, `role`, `reason`, `correlation_id`, `occurred_at` |
| 0007 | `worker_checkpoints` | `id` | `seq`, `worker_id`, `step_kind`, `step`, `replay_of`, `correlation_id`, `started_at`, `finished_at`, `status`, `outcome_kind`, `error_type` |

Indexes:

- `worker_control_events_worker` on `worker_id` and `seq`.
- `worker_checkpoints_worker` on `worker_id` and `seq`.

Check constraints hold `state`, `from_state`, and `to_state` to the four worker states. They hold `command` to the four commands, `step_kind` to the three step kinds, and `status` to the three checkpoint statuses.

## Rollback

The migration creates three tables only. Rollback drops them. No production data exists.
