# Execution Plan - durable-workflow-store

**Feature:** 0000002-durable-workflow-store
**Version:** 0.2.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-005-lease-policy.md](requirements/req-005-lease-policy.md) | Pure lease rule in domain |
| [req-006-lease-use-cases.md](requirements/req-006-lease-use-cases.md) | Lease port, use cases, and in-memory store |
| [req-007-postgres-adapters.md](requirements/req-007-postgres-adapters.md) | PostgreSQL adapters, migrations, contract suites, and CI database |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-005 | Performance | One transition commit | under 50 ms p95 over 50 commits | Integration test timing |
| NFR-006 | Concurrency | Commits of one version | 1 winner of 10 | Integration test |
| NFR-007 | Quality | Domain mutation score | 90 or more | StrykerJS break threshold |
| NFR-008 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |
| NFR-009 | Security | SQL construction | 0 queries built by string joins of input | P3 code review |

## API Summary

No HTTP API. Package APIs are in the requirement files.

## Data Model Summary

The full shape is in `src/application/docs/data-contract.md`.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Finding | application | id, state, version | has many TransitionEvent, has one Lease |
| TransitionEvent | application | findingId, sequence | belongs to Finding |
| IdempotencyRecord | application | key, outcome | none |
| Lease | application | findingId, holder, token, expiresAt | belongs to Finding |

## Component Interactions

```mermaid
flowchart LR
    A[application use cases] -->|decideLease| D[domain]
    A -->|FindingStore, LeaseStore| P[adapters]
    P -->|SQL| DB[(PostgreSQL)]
    T[test-support contract suites] -->|run against| P
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change: `Dependencies` gains `leases` | `src/application/test/test-req-003-transition-use-case.test.ts`, `src/application/test/test-req-004-demo-walk.test.ts` (both call `fakeDependencies`) | U2 |
| Workflow job or step edit: `ci.yml` gains a service | `src/domain/test/req-001-toolchain.test.ts` reads `ci.yml` | U3 |
| New test file | `vitest.config.ts` projects glob `src/*/vitest.config.ts` picks up `src/adapters/vitest.config.ts` | U1, U2, U3 |

## Branch-point reads

| File | Commit read | Unit |
|------|-------------|------|
| src/domain/src/index.ts | c442bee | U1 |
| src/domain/src/lease.ts | new | U1 |
| src/application/src/ports.ts | c442bee | U2 |
| src/application/src/index.ts | c442bee | U2 |
| src/application/src/leases.ts | new | U2 |
| src/test-support/src/index.ts | c442bee | U2 |
| src/test-support/src/fake-dependencies.ts | c442bee | U2 |
| src/test-support/src/in-memory-lease-store.ts | new | U2 |
| src/test-support/src/contracts.ts | new | U3 |
| src/adapters/ | new | U3 |
| .github/workflows/ci.yml | c442bee | U3 |
| package.json | c442bee | U3 |
| docs/architecture-overview.md | c442bee | U4 |
| docs/component-registry.md | c442bee | U4 |
| docs/dependency-graph.md | c442bee | U4 |
| docs/decisions-index.md | c442bee | U4 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | `src/domain/src/lease.ts`, domain index, domain test | 1 | U2 imports its types | none |
| U2 | U1 | application ports and lease use cases, in-memory lease store, tests | 2 | U3 implements its port | none |
| U3 | U2 | `src/adapters/`, contract suites, `ci.yml`, root `package.json` | 3 | none | pnpm-lock.yaml |
| U4 | U2 | `docs/architecture-overview.md`, `docs/component-registry.md`, `docs/dependency-graph.md`, `docs/decisions-index.md`, component docs | 3 | none | none |

Living docs unit: U4.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | SQL that runs on PostgreSQL 16 runs on 19 | CI fails and the SQL needs a change |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
