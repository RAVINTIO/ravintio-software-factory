---
title: "Feature Brief - walking-skeleton"
summary: "A TypeScript monorepo with CI and mutation gates, and a finding state machine walked from Candidate to PR open with fakes."
status: "approved"
version: "0.1.0"
---
# Feature Brief - walking-skeleton

**Feature ID:** 0000001-walking-skeleton

## Business Goal

Every later roadmap row needs a deterministic workflow core and a build that rejects weak tests. This row delivers both. A reviewer can run one command and watch a finding move from Candidate to PR open with a full audit trail.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Workspace and CI | As a maintainer, I run one install and one check command, so that every change gets type checks, tests, and mutation gates | must-have | 1 |
| Finding state machine | As a workflow owner, I rely on a pure state machine that allows only listed transitions by the authorised role, so that no worker can skip or bypass a stage | must-have | 1 |
| Transition use case and demo | As a reviewer, I run a demo that records each transition through ports and fakes, so that I can see what happened, who acted, and why | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All three | CI green and mutation thresholds met |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| domain | component-pack | new | Finding states, transition rules, role authority, and audit event values |
| application | component-pack | new | Use cases and ports that apply domain decisions to a store |
| test-support | component-pack | new | Deterministic fakes: in-memory store, fixed clock, sequential ids |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Finding state and transition events (in memory in this row) | application, through the `FindingStore` port | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| application | domain | function call | `decideTransition` returns an accepted event or a rejection |
| application | test-support | port implementation | `FindingStore`, `Clock`, `IdGenerator`, `SecurityEventSink` |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7, strict |
| Runtime | Node.js 26 LTS |
| Framework | none |
| Frontend | none |
| Database | none in this row |
| ORM | none |
| Testing | Vitest 5, StrykerJS 10 |
| IaC | none |
| Cloud | none |
| Compute | none |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- pnpm workspace, strict TypeScript, Vitest, StrykerJS, and a CI job.
- States and transitions from brief section 6, with one authorised role per transition.
- Transition events with actor, role, time, correlation id, states, reason, policy decision, evidence, and optional model metadata.
- Optimistic concurrency and idempotency keys in the transition use case.
- Denied actions sent to a security event sink.
- A demo command that walks one finding to PR open.

### Out of Scope
- PostgreSQL, leases, queues, object storage, browser, model calls, and HTTP.
- Automatic merge, deploy, or release.

### Deferred
- Durable storage and leases (row 2). Nothing in this row depends on them.
- A Deferred triage outcome and unblocking (row 5). The state machine treats Blocked as terminal until then.
- ESLint (row 9). typescript-eslint does not yet declare TypeScript 7 support.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Mutation score, domain | 90 or more | StrykerJS `break` threshold in CI |
| Mutation score, application | 80 or more | StrykerJS `break` threshold in CI |
| CI duration | under 10 minutes | GitHub Actions job time |
| Determinism | same input gives same events | unit tests with fixed clock and ids |

## Constraints and Assumptions

### Constraints
- Domain code imports no browser, model, network, or persistence module.
- Dependencies use current stable releases with a committed lockfile.

### Assumptions
- Node 26 strips TypeScript types at run time, so the repo needs no build step.

## Scenario Paths

**Happy path:**

> The demo records a Candidate, then triage moves it to Triaging and Ready. A fixer moves it to In progress and PR open. The demo prints five events in order.

**First-run path:**

> The store starts empty. Recording a candidate creates the finding at version 1 with one event.

**Error / sad path:**

> A request from the wrong role, a skipped stage, or a missing reason fails with a named reason. The store does not change. A role rejection also reaches the security event sink.

**Cross-session continuity:**

> A retry with the same idempotency key returns the first result and adds no event. A stale expected version fails with a conflict, and the caller reads again.

## Acceptance Criteria

- [ ] `pnpm install --frozen-lockfile` and `pnpm check` pass on Node 26, running type checks, tests, and mutation tests.
- [ ] CI runs `pnpm check` on every pull request and fails when a mutation score drops below its threshold.
- [ ] The domain allows exactly the transitions of brief section 6, each for one role, and rejects every other pair with a named reason.
- [ ] Each accepted transition yields a frozen event with every required field, and Ready and PR open need at least one evidence reference.
- [ ] The use case rejects a stale version, replays a repeated idempotency key without a new event, and reports role denials to the sink.
- [ ] `pnpm demo` prints five events from Candidate to PR open and exits 0.
