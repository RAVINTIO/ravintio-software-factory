---
title: "Requirement: REQ-026 - worker-control-policy"
summary: "A pure rule maps a worker state and a control command to the next state or a refusal, and says whether a state may start a step."
status: "active"
version: "0.8.0"
---
# Requirement: REQ-026 - worker-control-policy

**Feature:** 0000008-operations-and-observability
**Source:** US-025
**Priority:** must-have

## User Story

As an operator, I rely on a pure control rule, so that pause, drain, revoke, and resume behave the same everywhere.

## Functional Requirements

`src/domain/src/worker-control.ts` exports, through the domain index:

```ts
export const WORKER_STATES = ["running", "paused", "draining", "revoked"] as const;
export type WorkerState = (typeof WORKER_STATES)[number];
export const WORKER_COMMANDS = ["pause", "resume", "drain", "revoke"] as const;
export type WorkerCommand = (typeof WORKER_COMMANDS)[number];
export const WORKER_CONTROL_REFUSALS = ["already-running", "already-paused", "already-draining", "draining", "revoked"] as const;
export type WorkerControlRefusal = (typeof WORKER_CONTROL_REFUSALS)[number];
export type WorkerControlDecision =
  | { readonly kind: "applied"; readonly from: WorkerState; readonly to: WorkerState }
  | { readonly kind: "refused"; readonly reason: WorkerControlRefusal };
export function decideWorkerControl(state: WorkerState, command: WorkerCommand): WorkerControlDecision;
export function mayStartStep(state: WorkerState): boolean;
export function isWorkerState(value: unknown): value is WorkerState;
export function isWorkerCommand(value: unknown): value is WorkerCommand;
```

The rule follows this table exactly:

| From | pause | resume | drain | revoke |
|------|-------|--------|-------|--------|
| running | paused | refused `already-running` | draining | revoked |
| paused | refused `already-paused` | running | draining | revoked |
| draining | refused `draining` | running | refused `already-draining` | revoked |
| revoked | refused `revoked` | refused `revoked` | refused `revoked` | refused `revoked` |

- `mayStartStep` returns true for running only.
- The functions are pure. They read no clock and hold no state.

## Acceptance Criteria

- [ ] AC-1: every cell of the table
  - Given each of the 16 pairs of state and command
  - When `decideWorkerControl` runs
  - Then it returns the applied state or the refusal reason the table names
- [ ] AC-2: only running starts a step
  - Given each state
  - When `mayStartStep` runs
  - Then it returns true for running and false for the other three
- [ ] AC-3: guards reject unknown values
  - Given a known name, an unknown string, a number, and `undefined`
  - When `isWorkerState` and `isWorkerCommand` run
  - Then each accepts only the listed names

## Non-Functional Requirements

| NFR | Target |
|-----|--------|
| NFR-038 | Domain mutation score 90 or more |

## Out of Scope

- Who may send a command. REQ-027 checks the role.
