---
title: "Feature Brief - operator identity and cost limits"
summary: "Human-only actions need an operator id from a directory that a human edits, and model calls stop at a spend limit over a time window."
status: "approved"
version: "0.10.0"
---
# Feature Brief - operator identity and cost limits

**Feature ID:** 0000010-operator-identity-and-cost-limits

## Business Goal

The north star asks for narrow, technically enforced authority and for cost controls. Today any caller that claims the `human` role can pause a worker, replay a step, or prune checkpoints. Model calls record a cost estimate, but nothing stops them when spend climbs. This release binds the human role to a directory of operator ids and stops model calls at a spend limit.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Operator directory | As a security reviewer, I rely on human-only actions to refuse an actor id that no operator directory lists, so that a role claim alone grants nothing | must-have | 1 |
| Directory file | As an operator, I list operator ids in a JSON file that the system reads and never writes, so that the system cannot change its own permissions | must-have | 1 |
| Spend limit | As an operator, I set a spend limit over a time window, so that model calls stop before cost runs away | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| domain | component-pack | existing | Adds `parseOperatorDirectory`, `checkSpendLimit`, and `decideSpend` |
| application | component-pack | existing | Adds an `OperatorDirectory` port, the directory check on human-only actions, and the spend check in `callModel` |
| test-support | component-pack | existing | Adds `InMemoryOperatorDirectory`, `spentSince` on the in-memory model call store, and contract cases |
| adapters | component-pack | existing | Adds `loadOperatorDirectory`, `spentSince` on `PostgresModelCallStore`, and migration 0009 |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| operator directory file | the human operator | adapters reads it through the port, and never writes it |
| model calls | application | adapters sums their cost through the port |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Directory format | JSON with a version and a list of operator ids |
| Database | PostgreSQL through `pg`, with an additive index |
| Testing | Vitest 5, StrykerJS 10 |
| Build target | local |

## Scope Boundaries

### In Scope
- `parseOperatorDirectory` in the domain, and `loadOperatorDirectory` in adapters.
- An `OperatorDirectory` port that `controlWorker`, `replayCheckpoint`, and `pruneCheckpoints` consult after the role check.
- A `reason` on the denied worker control and denied prune events.
- A required `spendLimit` on `ModelGatewayConfig`, and `spentSince` on the model call store.
- A model call over the limit records a `denied` call and never reaches the provider.

### Out of Scope
- Authentication of the actor id. The operator CLI in row 14 supplies the id.
- Any write to the directory by the system. The north star forbids a change of permissions.
- A per-actor or per-prompt limit. One window covers all model calls.

### Deferred
- The denial rate limit, event retention, the Go pin, and a mutation campaign: row 11.
- ESLint and resilience tests: row 12.
- A reload of the directory without a restart: row 14.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Mutation score, domain | 90 or more | StrykerJS break threshold |
| Mutation score, application | 80 or more | StrykerJS break threshold |
| Spend sum | equals the sum of stored estimates to 6 decimal places | Contract tests in memory and on PostgreSQL |
| Directory writes | 0 writes by any component | A test that checks the file bytes and time after a load |

## Scenario Paths

**Happy path:**

> A listed operator pauses a worker and the control applies. A model call under the limit reaches the provider.

**First-run path:**

> An empty model call table sums to 0, so the first call goes through. A directory file with one operator loads.

**Error / sad path:**

> An unlisted actor with the human role gets `denied` and a security event with reason `unregistered-operator`. A model call at the limit gets `denied` and never reaches the provider. A malformed directory file fails the load with each problem.

**Cross-session continuity:**

> The spend sum reads stored calls, so a restart keeps the window. The directory file stays as the human left it.

## Acceptance Criteria

- [ ] Human-only actions deny an actor id that the directory does not list, with a security event that names the reason.
- [ ] `loadOperatorDirectory` loads a valid file, refuses a malformed one with each problem, and never writes the file.
- [ ] `callModel` denies a call once spend in the window reaches the limit, and records the denied call.
