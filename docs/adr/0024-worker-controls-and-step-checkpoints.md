---
title: "ADR 0024: Control workers by a stored state and gate every step with a checkpoint"
summary: "A human sets each worker to running, paused, draining, or revoked. runWorkerStep refuses a worker that is not running and stores one checkpoint for each step it runs, so a human can replay it."
status: "proposed"
component: "application"
version: "0.8.0"
---
# ADR-0024 - Control workers by a stored state and gate every step with a checkpoint

**Feature:** 0000008-operations-and-observability
**Component:** application
**Decided by:** agent
**Date:** 2026-12-25T10:39:28Z

## Context

Brief 13 asks every worker to support pause, drain, revoke, and replay from an auditable checkpoint. The north star asks that the system can stop and recover without losing auditability. ADR-0004 gives application ownership of workflow data. The use cases already use idempotency keys and leases, so a rerun of a committed step changes nothing.

## Decision

- Each worker id has one stored control state: running, paused, draining, or revoked. A worker with no stored state counts as running.
- A pure domain rule, `decideWorkerControl`, maps a state and a command to the next state or a refusal. Revoked is terminal. `mayStartStep` lets only a running worker start a step.
- Only the `human` role sends a control command or a replay. Any other role gets `denied` and a security event.
- The store writes the new state and its audit event in one transaction. It guards the write by the version it read, not the state, so a pause, resume, and pause race cannot pass unseen.
- `runWorkerStep` is the one gate for discovery, triage, and fix steps. It reads the state before each step, stores a started checkpoint, runs the step, and stores the outcome kind or the error class.
- A checkpoint stores the step command as JSON. The gate refuses a repository URL with a user name or password, so no checkpoint stores a repository credential. Row 9 checks other URLs in the stored command.
- `replayCheckpoint` reruns the stored step under a new correlation id and links the new checkpoint to the original.
- A control takes effect at the next step. A step that is running finishes.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A flag in each use case | No new port | Each use case repeats the check, and a new one can miss it | One gate keeps the rule in one place |
| Guard by the expected state | No version column | A pause, resume, and pause race passes with the same state | A version catches every lost race |
| Cancel a running step | Faster stop | Leaves a lease, a branch, or a model call half done | The use cases are idempotent, so a finish at the next step is safe |
| Store a snapshot of all state at each checkpoint | Full rewind | Copies evidence and duplicates owned data | The use cases rebuild state from their own stores |

## Consequences

**Positive:**
- An operator can stop, drain, revoke, and resume a worker, and each change has an actor, a reason, and a time.
- A failed step leaves a record with its error class, and a human can replay it.

**Negative:**
- Each step costs one extra read and two extra writes.
- A worker process must call `runWorkerStep` rather than call a use case directly. Row 9 runbooks state this.
