# Execution Plan - operations-and-observability

**Feature:** 0000008-operations-and-observability
**Version:** 0.8.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-026-worker-control-policy.md](requirements/req-026-worker-control-policy.md) | The worker control rule |
| [req-027-worker-controls-and-checkpoints.md](requirements/req-027-worker-controls-and-checkpoints.md) | `controlWorker`, `runWorkerStep`, `replayCheckpoint`, and the worker stores |
| [req-028-telemetry.md](requirements/req-028-telemetry.md) | The `Telemetry` port, the attribute filter, and the instrumentation |
| [req-029-opentelemetry-adapter.md](requirements/req-029-opentelemetry-adapter.md) | The `observability` component on the OpenTelemetry API |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-038 | Quality | Domain mutation score | 90 or more | StrykerJS break threshold |
| NFR-039 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |
| NFR-040 | Safety | Steps started by a worker that is not running | 0 | Use case test |
| NFR-041 | Security | Recorded telemetry attributes outside the allowlist | 0 | Use case test |
| NFR-042 | Supply chain | `@opentelemetry/api` version | exactly 1.10.0 in the lock file | Lock file check |

## API Summary

No HTTP API. Package APIs are in the requirement files. The observability component calls the OpenTelemetry API only.

## Data Model Summary

Migration 0007 adds three tables owned by application (ADR-0026).

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Worker control | application | worker_id, state, version | one for each worker |
| Worker control event | application | id, worker_id, command, from_state, to_state | many for each worker |
| Worker checkpoint | application | id, worker_id, step_kind, status, replay_of | many for each worker, each may name an original |

## Component Interactions

```mermaid
flowchart LR
    O[operator] -->|controlWorker, replayCheckpoint| A[application]
    W[worker process] -->|runWorkerStep| A
    A -->|decideWorkerControl, mayStartStep| D[domain]
    A -->|WorkerStore| P[adapters]
    P --> DB[(PostgreSQL)]
    A -->|Telemetry| T[observability]
    T -->|OpenTelemetry API| S[operator SDK and platform]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change: `Dependencies` gains `telemetry` | every application and test-support test that calls `fakeDependencies`. The fake fills the new member, so no test changes | U2 |
| Public interface change: `Dependencies` gains `workers` | the same tests. The fake fills the new member | U3 |
| Public interface change: `SecurityEvent` gains `denied-worker-control` | none found | U3 |
| New migration file | `src/adapters/test/test-req-007-postgres-adapters.test.ts:118` counts migration files, so it reads 7 with no edit | U3 |
| New component | root `vitest.config.ts` projects glob picks up `src/observability/vitest.config.ts` | U4 |
| New test file | `vitest.config.ts` projects glob picks up new files in each component | U1, U2, U3, U4 |

## Branch-point reads

Base: `origin/main` at 63a77f1.

| File | Commit read | Unit |
|------|-------------|------|
| src/domain/src/index.ts | 63a77f1 | U1 |
| src/domain/src/worker-control.ts | new | U1 |
| src/application/src/ports.ts | 63a77f1 | U2, U3 |
| src/application/src/index.ts | 63a77f1 | U2, U3 |
| src/application/src/telemetry.ts | new | U2 |
| src/application/src/apply-decision.ts | c442bee | U2 |
| src/application/src/model-call.ts | 4ba2430 | U2 |
| src/application/src/discovery.ts | beda11a | U2 |
| src/application/src/fix-finding.ts | 63a77f1 | U2 |
| src/application/src/workers.ts | new | U3 |
| src/test-support/src/index.ts | 63a77f1 | U2, U3 |
| src/test-support/src/fake-dependencies.ts | 63a77f1 | U2, U3 |
| src/test-support/src/contracts.ts | 4ba2430 | U3 |
| src/adapters/src/index.ts | 4ba2430 | U3 |
| src/adapters/migrations/0007-workers.sql | new | U3 |
| src/observability/src/opentelemetry-telemetry.ts | new | U4 |
| pnpm-lock.yaml | 63a77f1 | U4 |
| docs/architecture-overview.md | 63a77f1 | U5 |
| docs/component-registry.md | 63a77f1 | U5 |
| docs/dependency-graph.md | 63a77f1 | U5 |
| docs/decisions-index.md | 63a77f1 | U5 |
| README.md | 63a77f1 | U5 |
| product.yml | 63a77f1 | U5 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | `src/domain/src/worker-control.ts`, domain index, domain test | 1 | none | none |
| U2 | none | `src/application/src/telemetry.ts`, telemetry port, instrumented use cases, `RecordingTelemetry`, application and test-support tests | 1 | none | none |
| U3 | U1, U2 | worker port, `src/application/src/workers.ts`, `InMemoryWorkerStore`, the contract, `PostgresWorkerStore`, migration 0007 | 2 | none | none |
| U4 | U2 | `src/observability/`, `pnpm-lock.yaml` | 2 | none | `pnpm-lock.yaml` |
| U5 | U3, U4 | `docs/architecture-overview.md`, `docs/component-registry.md`, `docs/dependency-graph.md`, `docs/decisions-index.md`, component docs, README, `product.yml` | 3 | it describes every unit | none |

Living docs unit: U5.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-006 | The SDK in-memory exporters show what a real exporter receives | A platform drops an attribute that the test sees |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
