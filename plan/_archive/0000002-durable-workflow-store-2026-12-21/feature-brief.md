---
title: "Feature Brief - durable-workflow-store"
summary: "PostgreSQL storage for findings, events, and idempotency records, plus work leases with expiry."
status: "approved"
version: "0.2.0"
---
# Feature Brief - durable-workflow-store

**Feature ID:** 0000002-durable-workflow-store

## Business Goal

Workflow state must survive a worker crash, and two workers must never both win one transition. This row moves findings into PostgreSQL and adds work leases, so a crashed worker loses no committed work and its claim expires.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Lease policy | As a workflow owner, I rely on a pure lease rule, so that only one worker holds a finding at a time | must-have | 1 |
| Lease use cases | As a worker, I acquire, renew, and release a lease, so that my claim on a finding is explicit and expires | must-have | 1 |
| PostgreSQL adapters | As an operator, I keep findings, events, and leases in PostgreSQL, so that a crash loses no committed work | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| domain | component-pack | existing | Adds `decideLease` |
| application | component-pack | existing | Adds the `LeaseStore` port and lease use cases |
| test-support | component-pack | existing | Adds `InMemoryLeaseStore` and shared port contract suites |
| adapters | component-pack | new | PostgreSQL implementations of `FindingStore` and `LeaseStore`, and migrations |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| findings, transition_events, idempotency_records, work_leases | application | adapters implements the ports |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Database | PostgreSQL 19 in CI, 16 or later supported |
| ORM | none, `pg` 8.23.1 with parameterised SQL |
| Testing | Vitest 5, StrykerJS 10 |
| CI | GitHub Actions with a `postgres:19` service |
| Build target | local |

## Scope Boundaries

### In Scope
- `decideLease` with grant, renew, held, and invalid outcomes.
- `acquireLease` and `releaseLease` use cases and the `LeaseStore` port.
- `PostgresFindingStore`, `PostgresLeaseStore`, and an idempotent `migrate` function.
- One contract suite per port, run against the fake and the PostgreSQL adapter.

### Out of Scope
- Queues, object storage, and the HTTP API.
- Lease enforcement inside `transitionFinding`.

### Deferred
- Fixer lease enforcement: row 7. Until then a fixer may transition without a lease.
- Pause, drain, and replay: row 8.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Commit latency | under 50 ms p95 for one transition | Integration test timing on the CI database |
| Concurrency | exactly one winner among 10 commits of one version | Integration test |
| Mutation score, domain | 90 or more | StrykerJS break threshold |

## Scenario Paths

**Happy path:**

> A candidate and its transitions commit to PostgreSQL. A fixer acquires a lease, renews it, and releases it.

**First-run path:**

> `migrate` creates the schema on an empty database. A second run changes nothing.

**Error / sad path:**

> A stale version or a lease held by another worker returns a conflict. A failed commit leaves no partial row.

**Cross-session continuity:**

> A crashed worker loses nothing committed. Its lease expires at its deadline, and another worker can then acquire it.

## Acceptance Criteria

- [ ] `decideLease` grants a free or expired lease, renews for the same holder, and refuses another holder while the lease is live.
- [ ] `acquireLease` and `releaseLease` store leases through the port and refuse a release with the wrong token.
- [ ] The `FindingStore` and `LeaseStore` contract suites pass against both the fakes and PostgreSQL.
- [ ] Ten concurrent commits of one version leave one event and nine conflicts.
- [ ] `migrate` runs twice on one database without error.
- [ ] CI runs the PostgreSQL suite against a `postgres:19` service.
