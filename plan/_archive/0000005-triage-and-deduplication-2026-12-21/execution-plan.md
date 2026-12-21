# Execution Plan - triage-and-deduplication

**Feature:** 0000005-triage-and-deduplication
**Version:** 0.5.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-014-signals-and-keys.md](requirements/req-014-signals-and-keys.md) | Signal extraction, normalisation, and the key basis |
| [req-015-triage-policy.md](requirements/req-015-triage-policy.md) | Classification and the promote, defer, or reject decision |
| [req-016-candidate-signals.md](requirements/req-016-candidate-signals.md) | Candidates per signal in `runDiscovery`, the signal store, and migration 0004 |
| [req-017-triage-run.md](requirements/req-017-triage-run.md) | `triageFinding`, the triage store, and migration 0005 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-020 | Capacity | Signals per observation | 20 at most | Unit test |
| NFR-021 | Performance | One `triageFinding` call with fakes | under 50 ms | Unit test timing |
| NFR-022 | Quality | Domain mutation score | 90 or more | StrykerJS break threshold |
| NFR-023 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |
| NFR-024 | Concurrency | 10 concurrent registers of one key | 1 primary | Contract test on both stores |
| NFR-025 | Security | Role per use case | 0 transitions with another role | Unit tests on the recorded events |

## API Summary

No HTTP API. Package APIs are in the requirement files.

## Data Model Summary

The full shape is in `src/application/docs/data-contract.md`.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| FindingSignal | application | findingId, observationId, category | one per Candidate finding |
| Dedup key | application | dedupKey, primaryFindingId | has many sightings |
| TriageDecision | application | id, findingId, decision, reason | names one finding and one key |

## Component Interactions

```mermaid
flowchart LR
    R[runDiscovery] -->|extractSignals| D[domain]
    R -->|recordCandidate, role discovery| F[FindingStore]
    R -->|FindingSignalStore| P[adapters]
    T[triageFinding] -->|normaliseSignal, decideTriage| D
    T -->|transitionFinding, role triage| F
    T -->|TriageStore| P
    P -->|SQL| DB[(PostgreSQL)]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change: `Dependencies` gains `signals` and `triage` | `src/application/test/test-req-003-transition-use-case.test.ts`, `test-req-004-demo-walk.test.ts`, `test-req-006-lease-use-cases.test.ts`, `test-req-010-select-next-coverage.test.ts`, `test-req-012-record-observation.test.ts`, `test-req-013-run-discovery.test.ts` (all call `fakeDependencies`) | U3, U4 |
| Behaviour change: `runDiscovery` now records Candidates, so the shared id sequence advances more per run | `src/application/test/test-req-013-run-discovery.test.ts` checks ids and outcomes | U3 |
| New migration files | `src/adapters/test/test-req-007-postgres-adapters.test.ts` counts `.sql` files against `schema_migrations` | U3, U4 |
| New test file | `vitest.config.ts` projects glob picks up new files in each component | U1, U2, U3, U4 |

## Branch-point reads

Base: `origin/main` at 49b0d0b.

| File | Commit read | Unit |
|------|-------------|------|
| src/domain/src/index.ts | 49b0d0b | U1, U2 |
| src/domain/src/signals.ts | new | U1 |
| src/domain/src/triage-policy.ts | new | U2 |
| src/application/src/ports.ts | 49b0d0b | U3, U4 |
| src/application/src/index.ts | 49b0d0b | U3, U4 |
| src/application/src/discovery.ts | 49b0d0b | U3 |
| src/application/src/triage.ts | new | U4 |
| src/test-support/src/index.ts | 49b0d0b | U3, U4 |
| src/test-support/src/fake-dependencies.ts | 49b0d0b | U3, U4 |
| src/test-support/src/contracts.ts | 49b0d0b | U3, U4 |
| src/adapters/src/index.ts | 49b0d0b | U3, U4 |
| src/adapters/migrations/0004-finding-signals.sql | new | U3 |
| src/adapters/migrations/0005-triage.sql | new | U4 |
| docs/architecture-overview.md | 49b0d0b | U5 |
| docs/component-registry.md | 49b0d0b | U5 |
| docs/dependency-graph.md | 49b0d0b | U5 |
| docs/decisions-index.md | 49b0d0b | U5 |
| README.md | 49b0d0b | U5 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | `src/domain/src/signals.ts`, domain index, domain test | 1 | U2 and U3 call its rules | none |
| U2 | U1 | `src/domain/src/triage-policy.ts`, domain index, domain test | 2 | none | none |
| U3 | U1 | signal port, `runDiscovery`, signal fake, contract, PostgreSQL store, migration 0004 | 2 | none | none |
| U4 | U2, U3 | triage port, `triageFinding`, triage fake, contract, PostgreSQL store, migration 0005 | 3 | it needs both the policy and the signal store | PostgreSQL test database |
| U5 | U3 | `docs/architecture-overview.md`, `docs/component-registry.md`, `docs/dependency-graph.md`, `docs/decisions-index.md`, component docs, README | 3 | none | none |

Living docs unit: U5.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-003 | One entry id is a fair owner boundary for the key | A shared defect gets one finding per journey |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
