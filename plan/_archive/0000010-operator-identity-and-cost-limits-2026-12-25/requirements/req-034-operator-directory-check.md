---
title: "Requirement: REQ-034 - operator-directory-check"
summary: "Human-only actions deny a human actor id that the operator directory does not list, with a security event that names the reason."
status: "active"
version: "0.10.0"
---
# Requirement: REQ-034 - operator-directory-check

**Feature:** 0000010-operator-identity-and-cost-limits
**Source:** US-033
**Priority:** must-have

## User Story

As a security reviewer, I rely on human-only actions to refuse an unlisted actor id, so that a role claim alone grants nothing.

## Functional Requirements

`src/application/src/ports.ts` adds this port and a `Dependencies` field:

```ts
export type OperatorDirectory = {
  // True when the directory lists this exact actor id.
  isOperator(actorId: string): Promise<boolean>;
};
// Dependencies gains:
readonly operators: OperatorDirectory;
```

`src/application/src/ports.ts` adds `DENIAL_REASONS = ["role", "unregistered-operator"] as const` and its type `DenialReason`. The `denied-worker-control` and `denied-checkpoint-prune` security events gain `readonly reason: DenialReason`.

`controlWorker`, `replayCheckpoint`, and `pruneCheckpoints` keep their current checks in their current order. After the role check passes, each one asks `deps.operators.isOperator(actorId)`:

- `false` gives `denied` and records the same event kind as a role denial, with `reason: "unregistered-operator"`.
- A role denial records `reason: "role"`. It does not consult the directory.
- `true` continues as today.

`replayCheckpoint` names the checkpoint's worker id in the event, or `unknown`, as a role denial does.

`src/test-support` adds `InMemoryOperatorDirectory`, built from a list of ids. `fakeDependencies` lists `operator-1` and accepts an `operators` override. The application index exports `OperatorDirectory`, `DENIAL_REASONS`, and `DenialReason`.

## Acceptance Criteria

- [ ] AC-1: a listed operator acts
  - Given a directory that lists `operator-1`
  - When `operator-1` with the human role pauses a worker, replays a checkpoint, and prunes checkpoints
  - Then each action succeeds as before, and the sink holds no security event
- [ ] AC-2: an unlisted human gets denied
  - Given a directory that lists `operator-1`
  - When `operator-2` with the human role runs each of the three actions
  - Then each gets `denied`, no control event or checkpoint changes, and each records one event with `reason: "unregistered-operator"`
- [ ] AC-3: a role denial keeps its reason and order
  - Given a triage role with a listed id, and a blank field with an unlisted human
  - When each action runs
  - Then the triage role gets `denied` with `reason: "role"`, the blank field gets `invalid-command`, and neither consults the directory
