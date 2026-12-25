# Execution Plan - operator identity and cost limits

**Feature:** 0000010-operator-identity-and-cost-limits
**Version:** 0.10.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-034-operator-directory-check.md](requirements/req-034-operator-directory-check.md) | The `OperatorDirectory` port and the check in human-only actions |
| [req-035-operator-directory-file.md](requirements/req-035-operator-directory-file.md) | `parseOperatorDirectory` and `loadOperatorDirectory` |
| [req-036-spend-limit.md](requirements/req-036-spend-limit.md) | The spend limit in `callModel` and `spentSince` in both stores |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-048 | Quality | Domain mutation score | 90 or more | StrykerJS break threshold |
| NFR-049 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |
| NFR-050 | Quality | PostgreSQL stores against their contract suites | every contract case passes | Adapters tests on PostgreSQL 16 |
| NFR-051 | Security | Writes to the operator directory file by any component | 0 | The REQ-035 test checks the file bytes and modified time after a load |
| NFR-052 | Cost | Spend sum against the stored estimates | equal to 6 decimal places | `modelCallStoreContract` in memory and on PostgreSQL |

## API Summary

No HTTP API. Package APIs are in the requirement files.

## Data Model Summary

Migration 0009 adds one index on `model_calls` (ADR-0031). No table or column changes. The operator directory is a file that the human owns (ADR-0030).

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Operator directory | the human operator | version, operators | none |
| Model call | application | id, started_at, estimated_cost_usd, outcome, reason | none |

## Component Interactions

```mermaid
flowchart LR
    H[human operator] -->|edits| F[(operator directory file)]
    G[adapters] -->|readFile once| F
    C[caller] -->|controlWorker, replayCheckpoint, pruneCheckpoints| A[application]
    A -->|OperatorDirectory| G
    A -->|parseOperatorDirectory, checkSpendLimit, decideSpend| D[domain]
    F2[fixer] -->|callModel with spendLimit| A
    A -->|ModelCallStore.spentSince| G
    G --> DB[(PostgreSQL)]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change: `Dependencies` gains `operators` | `fakeDependencies` supplies it. No test builds `Dependencies` by hand | U1 |
| Behaviour change: an unlisted human gets `denied` | `src/application/test/test-req-027-worker-controls.test.ts` and `test-req-031-checkpoint-retention.test.ts` use `operator-1` for the human role, which the default directory lists | U1 |
| Public interface change: denied worker control and prune events gain `reason` | `src/application/test/test-req-027-worker-controls.test.ts:170` and `:439`, `src/application/test/test-req-031-checkpoint-retention.test.ts:114`, and `src/test-support/src/security-event-store-contract.ts:8` and `:44` | U1 |
| Public interface change: `ModelGatewayConfig` requires `spendLimit` | `src/application/test/test-req-020-model-call.test.ts:39` and `:209`, `test-req-024-fix-run.test.ts:178` and `:763`, `test-req-027-worker-controls.test.ts:79`, `test-req-028-telemetry.test.ts:59`, and `test-req-030-step-credential-check.test.ts:37` | U3 |
| Public interface change: `ModelCallStore` gains `spentSince` | `modelCallStoreContract` covers both stores. No test implements the port by hand | U3 |
| List change: `COUNTER_NAMES` gains `ravintio.model.spend_denials` | `src/application/test/test-req-028-telemetry.test.ts:95` asserts the exact list | U3 |
| New migration file | `src/adapters/test/test-req-007-postgres-adapters.test.ts:119` counts applied migrations from the folder, so it reads 9 with no edit | U3 |
| New test file | `vitest.config.ts` projects glob picks up new files in each component | U1, U2, U3 |

## Branch-point reads

Base: `origin/main` at ce58bd4.

| File | Commit read | Unit |
|------|-------------|------|
| src/application/src/ports.ts | ce58bd4 | U1, U3 |
| src/application/src/workers.ts | ce58bd4 | U1 |
| src/application/src/index.ts | ce58bd4 | U1, U3 |
| src/test-support/src/fake-dependencies.ts | eebe4d2 | U1 |
| src/test-support/src/in-memory-operator-directory.ts | new | U1 |
| src/test-support/src/index.ts | ce58bd4 | U1 |
| src/test-support/src/security-event-store-contract.ts | ce58bd4 | U1 |
| src/application/test/test-req-027-worker-controls.test.ts | eebe4d2 | U1, U3 |
| src/application/test/test-req-031-checkpoint-retention.test.ts | ce58bd4 | U1 |
| src/domain/src/operator-directory.ts | new | U2 |
| src/domain/src/index.ts | ce58bd4 | U2, U3 |
| src/adapters/src/operator-directory-file.ts | new | U2 |
| src/adapters/src/index.ts | ce58bd4 | U2, U3 |
| src/domain/src/spend-limit.ts | new | U3 |
| src/application/src/model-call.ts | eebe4d2 | U3 |
| src/application/src/telemetry.ts | ce58bd4 | U3 |
| src/test-support/src/in-memory-model-call-store.ts | 4ba2430 | U3 |
| src/test-support/src/contracts.ts | ce58bd4 | U3 |
| src/adapters/src/postgres-model-call-store.ts | 4ba2430 | U3 |
| src/adapters/migrations/0009-model-calls-started-at.sql | new | U3 |
| src/application/test/test-req-020-model-call.test.ts | 4ba2430 | U3 |
| src/application/test/test-req-024-fix-run.test.ts | 63a77f1 | U3 |
| src/application/test/test-req-028-telemetry.test.ts | ce58bd4 | U3 |
| src/application/test/test-req-030-step-credential-check.test.ts | ce58bd4 | U3 |
| README.md | ce58bd4 | U4 |
| docs/architecture-overview.md | ce58bd4 | U4 |
| docs/component-registry.md | ce58bd4 | U4 |
| docs/dependency-graph.md | ce58bd4 | U4 |
| docs/decisions-index.md | ce58bd4 | U4 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | `ports.ts`, `workers.ts`, application index, `InMemoryOperatorDirectory`, `fakeDependencies`, test-support index, the security contract, REQ-027 and REQ-031 tests | 1 | it defines the port that U2 implements | none |
| U2 | U1 | `operator-directory.ts` in domain and adapters, domain index, adapters index | 2 | it writes the domain and adapters indexes before U3 | none |
| U3 | U2 | `spend-limit.ts`, `ports.ts`, `model-call.ts`, `telemetry.ts`, both model call stores, the contract, migration 0009, the indexes, and the config in six tests | 3 | it writes `ports.ts` after U1 and the indexes after U2 | none |
| U4 | U3 | `README.md`, `docs/architecture-overview.md`, `docs/component-registry.md`, `docs/dependency-graph.md`, `docs/decisions-index.md`, and component docs | 4 | it describes every unit | none |

Living docs unit: U4. It also points the component docs at the new row numbers. The test-writers for U2 and U3 write only new test files, so they may run in batch 1.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-008 | One spend window over all model calls is enough for now | One busy role can use up the budget of another |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
