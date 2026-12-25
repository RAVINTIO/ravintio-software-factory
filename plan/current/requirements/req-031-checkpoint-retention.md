---
title: "Requirement: REQ-031 - checkpoint-retention"
summary: "A human prunes finished and failed checkpoints older than a cutoff, and the store keeps every checkpoint that a kept replay names."
status: "active"
version: "0.9.0"
---
# Requirement: REQ-031 - checkpoint-retention

**Feature:** 0000009-hardening-and-runbooks
**Source:** US-031
**Priority:** must-have

## User Story

As an operator, I prune old finished and failed checkpoints, so that the table stays bounded and replay links stay whole.

## Functional Requirements

`src/application/src/ports.ts` adds to `WorkerStore`:

```ts
// Removes finished and failed checkpoints whose finishedAt is before `before`.
// Keeps any checkpoint that a kept checkpoint names in replayOf, through the whole chain.
// Never removes a started checkpoint or a control event. Returns the removed count.
pruneCheckpoints(before: string): Promise<number>;
```

`src/application/src/ports.ts` adds this `SecurityEvent` member:

```ts
| {
    readonly kind: "denied-checkpoint-prune";
    readonly occurredAt: string;
    readonly actorId: string;
    readonly role: Role;
    readonly correlationId: string;
  }
```

`src/application/src/workers.ts` exports, through the application index:

```ts
export type PruneCheckpointsCommand = {
  readonly olderThanDays: number;
  readonly actorId: string;
  readonly role: Role;
  readonly correlationId: string;
};
export type PruneCheckpointsOutcome =
  | { readonly kind: "pruned"; readonly removed: number; readonly before: string }
  | { readonly kind: "denied" }
  | { readonly kind: "invalid-command"; readonly detail: string };
export function pruneCheckpoints(deps: Dependencies, command: PruneCheckpointsCommand): Promise<PruneCheckpointsOutcome>;
```

- A blank `actorId` or `correlationId` gives `invalid-command` with `{field} must not be blank`.
- `olderThanDays` must be a whole number from 1 to 3650. Otherwise the outcome is `invalid-command` with `olderThanDays must be a whole number from 1 to 3650`.
- Checks run in this order: blank fields, then days, then role.
- A role other than `human` gives `denied` and records a `denied-checkpoint-prune` event through `recordSecurityEvent`.
- `before` is the clock time minus `olderThanDays` days, as an ISO-8601 string.
- The use case opens a `worker.prune` span with `correlation.id`. It counts `ravintio.worker.checkpoints.pruned` by the removed number. `SPAN_NAMES` and `COUNTER_NAMES` gain both names.

`InMemoryWorkerStore` and `PostgresWorkerStore` implement `pruneCheckpoints`. `workerStoreContract` covers it, so both pass the same cases. PostgreSQL runs one `DELETE` with a recursive CTE for the kept chain, in one statement.

## Acceptance Criteria

- [ ] AC-1: old finished and failed checkpoints go
  - Given finished, failed, and started checkpoints on both sides of a cutoff, and two control events
  - When a human runs `pruneCheckpoints` with 30 days
  - Then only the old finished and failed checkpoints go, `removed` counts them, and both control events stay
- [ ] AC-2: replay chains stay whole
  - Given an old checkpoint A, an old replay B of A, and a new replay C of B
  - When the store prunes with a cutoff after A and B
  - Then A, B, and C all stay
  - And without C, both A and B go
- [ ] AC-3: refusals
  - Given a triage role, a zero, a fraction, a value of 3651, and a blank actor
  - When `pruneCheckpoints` runs with each
  - Then the role gets `denied` with one `denied-checkpoint-prune` event, the others get `invalid-command`, and no checkpoint goes

## Non-Functional Requirements

| NFR | Target |
|-----|--------|
| NFR-044 | Application mutation score 80 or more |
| NFR-045 | The PostgreSQL store passes the same contract cases as the in-memory store |

## Out of Scope

- A schedule for pruning. Row 12 adds the operator CLI that runs it.
- Retention of observations and evidence.
