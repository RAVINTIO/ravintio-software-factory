# Execution Plan - hardening

**Feature:** 0000009-hardening-and-runbooks
**Version:** 0.9.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-030-step-credential-check.md](requirements/req-030-step-credential-check.md) | `hasCredential` and the gate check |
| [req-031-checkpoint-retention.md](requirements/req-031-checkpoint-retention.md) | `pruneCheckpoints` and the store methods |
| [req-032-security-event-store.md](requirements/req-032-security-event-store.md) | The `SecurityEventStore` port and `PostgresSecurityEventStore` |
| [req-033-secret-scan.md](requirements/req-033-secret-scan.md) | gitleaks in `pnpm check` and CI, with its test |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-043 | Quality | Domain mutation score | 90 or more | StrykerJS break threshold |
| NFR-044 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |
| NFR-045 | Quality | PostgreSQL stores against their contract suites | every contract case passes | Adapters tests on PostgreSQL 16 |
| NFR-046 | Security | Secret scan of the repository history | exit 0 in a clean clone | `pnpm secrets` in P3 |
| NFR-047 | Security | Credentials in stored checkpoints and security events | 0 | Use case tests and a P3 scan of each table |

## API Summary

No HTTP API. Package APIs are in the requirement files.

## Data Model Summary

Migration 0008 adds one table owned by application (ADR-0029). Pruning deletes rows from `worker_checkpoints` and changes no schema (ADR-0028).

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Security event | application | seq, kind, occurred_at, correlation_id, event | none |
| Worker checkpoint | application | id, status, finished_at, replay_of | each may name an original, which pruning keeps |

## Component Interactions

```mermaid
flowchart LR
    M[maintainer] -->|pnpm check| G[gitleaks]
    CI[CI job] -->|go install, then pnpm check| G
    W[worker caller] -->|runWorkerStep| A[application]
    O[operator] -->|pruneCheckpoints| A
    A -->|hasCredential| D[domain]
    A -->|WorkerStore, SecurityEventStore| P[adapters]
    P --> DB[(PostgreSQL)]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change: `WorkerStore` gains `pruneCheckpoints` | `workerStoreContract` covers both stores. No test implements the port by hand | U2 |
| Public interface change: `SecurityEvent` gains `denied-checkpoint-prune` | none found | U2 |
| Behaviour change: `runWorkerStep` refuses a credential in any field | `src/application/test/test-req-027-worker-controls.test.ts` steps hold no credential, so none changes. The remote URL check keeps its detail | U1 |
| Script change: `check` starts with `pnpm secrets` | `src/domain/test/req-001-toolchain.test.ts:17` asserts the exact `check` string. U4 updates it | U4 |
| Workflow change: `ci.yml` gains steps | `src/domain/test/req-001-toolchain.test.ts:35` and `:45` read the workflow. The new steps keep their order checks true | U4 |
| New migration file | `src/adapters/test/test-req-007-postgres-adapters.test.ts:118` counts migration files, so it reads 8 with no edit | U3 |
| New component | root `vitest.config.ts` projects glob picks up `src/quality-gates/vitest.config.ts` | U4 |
| New test file | `vitest.config.ts` projects glob picks up new files in each component | U1, U2, U3, U4 |

## Branch-point reads

Base: `origin/main` at eebe4d2.

| File | Commit read | Unit |
|------|-------------|------|
| src/domain/src/redaction.ts | 63a77f1 | U1 |
| src/domain/src/index.ts | eebe4d2 | U1 |
| src/application/src/workers.ts | eebe4d2 | U1, U2 |
| src/application/src/ports.ts | eebe4d2 | U2, U3 |
| src/application/src/telemetry.ts | eebe4d2 | U2, U3 |
| src/application/src/index.ts | eebe4d2 | U2, U3 |
| src/test-support/src/in-memory-worker-store.ts | eebe4d2 | U2 |
| src/test-support/src/recording-security-sink.ts | c442bee | U3 |
| src/test-support/src/contracts.ts | eebe4d2 | U2, U3 |
| src/test-support/src/index.ts | eebe4d2 | U3 |
| src/adapters/src/postgres-worker-store.ts | eebe4d2 | U2 |
| src/adapters/src/postgres-security-event-store.ts | new | U3 |
| src/adapters/migrations/0008-security-events.sql | new | U3 |
| src/adapters/src/index.ts | eebe4d2 | U3 |
| src/domain/test/req-001-toolchain.test.ts | 49b0d0b | U4 |
| package.json | c75d7b2 | U4 |
| .github/workflows/ci.yml | 49b0d0b | U4 |
| .gitleaks.toml | new | U4 |
| src/quality-gates/ | new | U4 |
| README.md | eebe4d2 | U5 |
| docs/architecture-overview.md | eebe4d2 | U5 |
| docs/component-registry.md | eebe4d2 | U5 |
| docs/dependency-graph.md | eebe4d2 | U5 |
| docs/decisions-index.md | eebe4d2 | U5 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | `src/domain/src/redaction.ts`, domain index, `src/application/src/workers.ts`, domain and application tests | 1 | none | none |
| U4 | none | `.gitleaks.toml`, `package.json`, `ci.yml`, `src/quality-gates/`, `req-001-toolchain.test.ts`, `pnpm-lock.yaml` | 1 | none | `pnpm-lock.yaml` |
| U2 | U1 | worker port, `src/application/src/workers.ts`, `InMemoryWorkerStore`, the worker contract, `PostgresWorkerStore` | 2 | it writes `workers.ts` after U1 | none |
| U3 | U2 | security port, `telemetry.ts`, `RecordingSecuritySink`, the security contract, `PostgresSecurityEventStore`, migration 0008 | 3 | it writes `ports.ts` and `contracts.ts` after U2 | none |
| U5 | U3, U4 | `docs/architecture-overview.md`, `docs/component-registry.md`, `docs/dependency-graph.md`, `docs/decisions-index.md`, component docs, README | 4 | it describes every unit | none |

Living docs unit: U5. The test-writers for U2 and U3 write only new test files, so they may run in batch 1.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-007 | The default gitleaks rules match the credential kinds this project handles | A provider key with no default rule passes the scan |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
