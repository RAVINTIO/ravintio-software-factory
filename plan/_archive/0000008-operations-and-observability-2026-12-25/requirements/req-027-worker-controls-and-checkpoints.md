---
title: "Requirement: REQ-027 - worker-controls-and-checkpoints"
summary: "A human pauses, drains, revokes, or resumes a worker with an audit event. Every worker step runs through a gate that stores a checkpoint, and a human replays a stored checkpoint."
status: "active"
version: "0.8.0"
---
# Requirement: REQ-027 - worker-controls-and-checkpoints

**Feature:** 0000008-operations-and-observability
**Source:** US-026
**Priority:** must-have

## User Story

As an operator, I control a worker and replay a stored step, so that I can recover work with a full audit trail.

## Functional Requirements

### Port

`src/application/src/ports.ts` adds these types. `Dependencies` gains `workers: WorkerStore`.

```ts
export type WorkerStepKind = "discovery" | "triage" | "fix";
export type WorkerStep =
  | { readonly kind: "discovery"; readonly command: RunDiscoveryCommand }
  | { readonly kind: "triage"; readonly command: TriageFindingCommand }
  | { readonly kind: "fix"; readonly command: FixFindingCommand };

export type WorkerControl = { readonly workerId: string; readonly state: WorkerState; readonly version: number; readonly updatedAt: string };
export type WorkerControlEvent = {
  readonly id: string; readonly workerId: string; readonly command: WorkerCommand;
  readonly from: WorkerState; readonly to: WorkerState;
  readonly actorId: string; readonly role: Role; readonly reason: string;
  readonly correlationId: string; readonly occurredAt: string;
};
export type CheckpointStatus = "started" | "finished" | "failed";
export type Checkpoint = {
  readonly id: string; readonly workerId: string; readonly step: WorkerStep;
  readonly replayOf: string | null; readonly correlationId: string;
  readonly startedAt: string; readonly finishedAt: string | null;
  readonly status: CheckpointStatus; readonly outcomeKind: string | null; readonly errorType: string | null;
};
export type CheckpointResult = {
  readonly status: "finished" | "failed"; readonly finishedAt: string;
  readonly outcomeKind: string | null; readonly errorType: string | null;
};
export type ApplyControlResult = { readonly kind: "ok" } | { readonly kind: "conflict" };

export type WorkerStore = {
  getControl(workerId: string): Promise<WorkerControl | undefined>;
  // Writes the new state and the event in one transaction. expectedVersion 0 means no stored control.
  applyControl(event: WorkerControlEvent, expectedVersion: number): Promise<ApplyControlResult>;
  controlEvents(workerId: string): Promise<readonly WorkerControlEvent[]>; // oldest first
  startCheckpoint(checkpoint: Checkpoint): Promise<void>;
  finishCheckpoint(id: string, result: CheckpointResult): Promise<void>;
  getCheckpoint(id: string): Promise<Checkpoint | undefined>;
  checkpoints(workerId: string, limit: number): Promise<readonly Checkpoint[]>; // newest first
};
```

`SecurityEvent` gains this member:

```ts
| { readonly kind: "denied-worker-control"; readonly occurredAt: string; readonly actorId: string; readonly role: Role;
    readonly workerId: string; readonly action: WorkerCommand | "replay"; readonly correlationId: string }
```

### Use cases

`src/application/src/workers.ts` exports, through the application index:

```ts
export type ControlWorkerCommand = {
  readonly workerId: string; readonly command: WorkerCommand; readonly actorId: string;
  readonly role: Role; readonly reason: string; readonly correlationId: string;
};
export type ControlWorkerOutcome =
  | { readonly kind: "applied"; readonly event: WorkerControlEvent }
  | { readonly kind: "refused"; readonly reason: WorkerControlRefusal }
  | { readonly kind: "denied" } | { readonly kind: "conflict" }
  | { readonly kind: "invalid-command"; readonly detail: string };
export function controlWorker(deps: Dependencies, command: ControlWorkerCommand): Promise<ControlWorkerOutcome>;

export type RunWorkerStepCommand = {
  readonly workerId: string; readonly step: WorkerStep; readonly correlationId: string; readonly replayOf?: string;
};
export type WorkerStepOutcome = RunDiscoveryOutcome | TriageFindingOutcome | FixFindingOutcome;
export type RunWorkerStepOutcome =
  | { readonly kind: "ran"; readonly checkpointId: string; readonly outcome: WorkerStepOutcome }
  | { readonly kind: "held"; readonly state: WorkerState }
  | { readonly kind: "invalid-command"; readonly detail: string };
export function runWorkerStep(deps: Dependencies, command: RunWorkerStepCommand): Promise<RunWorkerStepOutcome>;

export type ReplayCheckpointCommand = {
  readonly checkpointId: string; readonly actorId: string; readonly role: Role; readonly correlationId: string;
};
export type ReplayCheckpointOutcome =
  | RunWorkerStepOutcome | { readonly kind: "denied" } | { readonly kind: "not-found" };
export function replayCheckpoint(deps: Dependencies, command: ReplayCheckpointCommand): Promise<ReplayCheckpointOutcome>;
```

`controlWorker` runs in this order:

1. A blank `workerId`, `actorId`, `reason`, or `correlationId`, or an unknown command, gives `invalid-command`.
2. A role other than `human` gives `denied`. It records a `denied-worker-control` security event with the command as `action`.
3. The stored control, or running at version 0 when none exists, goes to `decideWorkerControl`. A refusal gives `refused`.
4. The store applies one event with a new id and the clock time. A lost race gives `conflict`.

`runWorkerStep` runs in this order:

1. A blank `workerId` or `correlationId`, or a blank `replayOf` when present, gives `invalid-command`.
2. A fix step whose `workspace.remoteUrl` parses as a URL with a user name or password gives `invalid-command`. A checkpoint never stores a credential.
3. If `mayStartStep` fails on the stored state, the result is `held` with the state. No checkpoint and no use case run.
4. The store records a `started` checkpoint with a new id, the step, `replayOf` or null, the correlation id, and the clock time.
5. The step runs `runDiscovery`, `triageFinding`, or `fixFinding` by its kind.
6. The store finishes the checkpoint with `finished` and the outcome's `kind`.
7. A thrown error finishes the checkpoint with `failed` and the error's class name, then rethrows.

`replayCheckpoint` gives `invalid-command` for a blank field, and `denied` for a role other than `human` with a `replay` security event. The denied event names the checkpoint's worker id, or `unknown` when no checkpoint has that id. It gives `not-found` for an unknown id. Otherwise it calls `runWorkerStep` with the stored worker id and step, the new correlation id, and `replayOf` set to the checkpoint id.

### Stores

- `src/test-support` adds `InMemoryWorkerStore` and `workerStoreContract(name, factory)`. `fakeDependencies` returns `workers: InMemoryWorkerStore`.
- `src/adapters` adds `PostgresWorkerStore` and `migrations/0007-workers.sql`. The migration adds `worker_controls`, `worker_control_events`, and `worker_checkpoints`. Each table has a check on its enumerated columns. Events and checkpoints carry a `seq` column for a stable order.
- Both stores pass `workerStoreContract`. `applyControl` with a stale version gives `conflict` and writes nothing.

## Acceptance Criteria

- [ ] AC-1: human controls with an audit trail
  - Given a worker with no stored control
  - When a human pauses, resumes, drains, and revokes it
  - Then each command gives `applied`, the events list all four in order, and a fifth command gives `refused` `revoked`
  - But a `triage` role gets `denied` and a `denied-worker-control` security event
- [ ] AC-2: the gate holds a stopped worker and checkpoints a running one
  - Given a paused worker and a running worker
  - When each runs a triage step
  - Then the paused one gets `held` with no checkpoint, and the running one gets `ran` with one `finished` checkpoint
  - And a step that throws leaves one `failed` checkpoint with the error class name, and the error rethrows
- [ ] AC-3: replay links to the original
  - Given a stored checkpoint
  - When a human replays it
  - Then a new checkpoint holds `replayOf` set to the original id
  - And a replay of a triage step that already committed leaves the finding's state and events unchanged

## Non-Functional Requirements

| NFR | Target |
|-----|--------|
| NFR-039 | Application mutation score 80 or more |
| NFR-040 | A worker that is not running starts no step, measured by the use case test |

## Out of Scope

- A worker process, a scheduler, and a command line.
