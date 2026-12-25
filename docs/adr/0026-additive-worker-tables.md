---
title: "ADR 0026: Store worker controls and checkpoints in three additive tables owned by application"
summary: "Migration 0007 adds worker_controls, worker_control_events, and worker_checkpoints. It changes no existing table."
status: "proposed"
component: "application"
version: "0.8.0"
---
# ADR-0026 - Store worker controls and checkpoints in three additive tables owned by application

**Feature:** 0000008-operations-and-observability
**Component:** application
**Decided by:** agent
**Date:** 2026-12-25T10:39:28Z

## Context

ADR-0024 needs a durable control state, an audit event for each control, and a checkpoint for each step. ADR-0004 gives application ownership of workflow data, and ADR-0006 stores it in PostgreSQL with plain SQL migrations. CLAUDE.md lets the agent decide an additive change and record it in an ADR. The proposal is at `src/application/docs/migrations/proposed-workers.md`.

## Decision

- Migration 0007 adds `worker_controls` with one row for each worker: its state, a version, and the update time.
- It adds `worker_control_events`, append-only, with the command, both states, the actor, the role, the reason, the correlation id, and the time.
- It adds `worker_checkpoints` with the step kind, the step command as `jsonb`, the replay link, the status, the outcome kind, and the error class.
- Check constraints hold the state, command, step kind, and status columns to their listed values. Events and checkpoints carry a `seq` identity column for a stable order.
- The migration adds and changes nothing else, so the agent decides it here.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| One table with the state on the latest event | Fewer tables | Each read scans events | A state row gives a version to guard |
| Store checkpoints in the finding events | No new table | Discovery steps have no finding | A checkpoint belongs to a worker |

## Consequences

**Positive:**
- An operator can audit each control and each step by worker id or correlation id.

**Negative:**
- Checkpoints grow with each step. Row 9 adds the retention rule.
