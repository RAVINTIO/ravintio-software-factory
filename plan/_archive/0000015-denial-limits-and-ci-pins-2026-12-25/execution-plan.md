# Execution Plan - denial limits and CI pins

**Feature:** 0000015-denial-limits-and-ci-pins
**Version:** 0.11.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-037-security-event-limit.md](requirements/req-037-security-event-limit.md) | The event limit in `recordSecurityEvent` and `countSince` in both stores |
| [req-038-security-event-retention.md](requirements/req-038-security-event-retention.md) | `pruneSecurityEvents` and `pruneBefore` in both stores |
| [req-039-ci-pins-and-campaign.md](requirements/req-039-ci-pins-and-campaign.md) | The pinned gitleaks download and the weekly mutation workflow |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-053 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |
| NFR-054 | Quality | PostgreSQL stores against their contract suites | every contract case passes | Adapters tests on PostgreSQL 16 |
| NFR-055 | Security | Stored events for one subject in 60 minutes, for serial writes | exactly 100 | `securityEventStoreContract` and the REQ-037 use case test |
| NFR-056 | Security | Youngest age that a prune may remove | 90 days | REQ-038 use case tests |
| NFR-057 | Security | Floating toolchains and unpinned actions in CI | 0 | quality-gates tests on both workflow files |

## API Summary

No HTTP API. Package APIs are in the requirement files.

## Data Model Summary

Migration 0010 adds a nullable `subject` column and an index to `security_events`. It also widens the kind check by one kind (ADR-0032, ADR-0033). No column or table goes.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Security event | application | seq, kind, occurred_at, subject, event | none |

## Component Interactions

```mermaid
flowchart LR
    U[use cases] -->|recordSecurityEvent| A[application]
    O[human operator] -->|pruneSecurityEvents| A
    A -->|countSince, record, pruneBefore| G[adapters]
    A -->|suppressed and pruned counters| T[Telemetry]
    G --> DB[(PostgreSQL)]
    CI[ci.yml] -->|sha256sum -c| R[gitleaks release archive]
    M[mutation.yml weekly] -->|pnpm mutate| S[StrykerJS]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change: `SecurityEventSink.record` takes a subject, and the port gains `countSince` and `pruneBefore` | `src/test-support/src/security-event-store-contract.ts:63` calls `store.record(event)`. `RecordingSecuritySink` and `PostgresSecurityEventStore` implement the port | U1, U2 |
| Behaviour change: events over the limit land nowhere | No test records 100 events for one subject. `src/application/test/test-req-013-run-discovery.test.ts` raises a few blocked requests under one entry | U1 |
| List change: `COUNTER_NAMES` gains two names | `src/application/test/test-req-028-telemetry.test.ts:95` asserts the exact list | U1, U2 |
| List change: `SPAN_NAMES` gains `security.prune` | `src/application/test/test-req-028-telemetry.test.ts` asserts the exact span list | U2 |
| List change: `SECURITY_EVENT_KINDS` gains `denied-security-prune` | `src/application/test/test-req-032-security-events.test.ts:29` asserts the five kinds in order. `security-event-store-contract.ts:66` round-trips five kinds | U2 |
| New migration file | `src/adapters/test/test-req-007-postgres-adapters.test.ts` counts applied migrations from the folder, so it reads 10 with no edit | U1 |
| CI change: no `go install` | `src/quality-gates/test/test-req-033-secret-scan.test.ts:132` expects the `go install` line | U3 |
| New test file | `vitest.config.ts` projects glob picks up new files in each component | U1, U2, U3 |

## Branch-point reads

Base: `origin/main` at 75971aa.

| File | Commit read | Unit |
|------|-------------|------|
| src/application/src/security-events.ts | new | U1, U2 |
| src/application/src/ports.ts | 75971aa | U1, U2 |
| src/application/src/telemetry.ts | 75971aa | U1, U2 |
| src/application/src/index.ts | 75971aa | U1, U2 |
| src/test-support/src/recording-security-sink.ts | ce58bd4 | U1, U2 |
| src/test-support/src/security-event-store-contract.ts | 75971aa | U1, U2 |
| src/adapters/src/postgres-security-event-store.ts | ce58bd4 | U1, U2 |
| src/adapters/migrations/0010-security-event-limits.sql | new | U1, U2 |
| src/adapters/test/test-req-032-security-event-store-postgres.test.ts | ce58bd4 | U1 |
| src/application/test/test-req-028-telemetry.test.ts | 75971aa | U1, U2 |
| src/application/test/test-req-032-security-events.test.ts | ce58bd4 | U2 |
| .github/workflows/ci.yml | ce58bd4 | U3 |
| .github/workflows/mutation.yml | new | U3 |
| src/quality-gates/test/test-req-033-secret-scan.test.ts | ce58bd4 | U3 |
| README.md | 75971aa | U4 |
| docs/architecture-overview.md | 75971aa | U4 |
| docs/component-registry.md | 75971aa | U4 |
| docs/dependency-graph.md | 75971aa | U4 |
| docs/decisions-index.md | 75971aa | U4 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | `security-events.ts`, `ports.ts`, `telemetry.ts`, application index, `RecordingSecuritySink`, the security contract, the PostgreSQL store, migration 0010, and the REQ-028 test | 1 | none | none |
| U3 | none | `ci.yml`, `mutation.yml`, and the quality-gates tests | 1 | none | none |
| U2 | U1 | `security-events.ts`, `ports.ts`, `telemetry.ts`, application index, both stores, the contract, migration 0010, and the REQ-028 and REQ-032 tests | 2 | it writes the files that U1 writes | none |
| U4 | U2, U3 | `README.md`, `docs/architecture-overview.md`, `docs/component-registry.md`, `docs/dependency-graph.md`, `docs/decisions-index.md`, and component docs | 3 | it describes every unit | none |

Living docs unit: U4. The U2 test-writer writes only new test files, so it may run in batch 1.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-009 | gitleaks `v8.30.1` stays the current stable release | CI runs an older scanner until a later row bumps the pin |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
