# Execution Plan - lint and resilience tests

**Feature:** 0000016-lint-and-resilience-tests
**Version:** 0.12.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-040-lint-in-check.md](requirements/req-040-lint-in-check.md) | oxlint with type-aware rules in `pnpm check` |
| [req-041-transient-model-failures.md](requirements/req-041-transient-model-failures.md) | `model-unavailable` for transient model failures in `fixFinding` |
| [req-042-worker-resilience-suite.md](requirements/req-042-worker-resilience-suite.md) | `faultyDependencies` and the worker resilience suite |
| [req-043-worker-security-suite.md](requirements/req-043-worker-security-suite.md) | `HOSTILE_INPUTS` and the worker security suite |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-058 | Quality | Lint findings on `src` | 0 errors and 0 warnings | `pnpm lint` exit code |
| NFR-059 | Performance | Lint time on the CI runner | under 10 seconds | CI job log |
| NFR-060 | Quality | Domain mutation score | 90 or more | StrykerJS break threshold |
| NFR-061 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |
| NFR-062 | Reliability | Findings that a transient model failure moves to Blocked | 0 | REQ-041 use case tests |

## API Summary

No HTTP API. Package APIs are in the requirement files.

## Data Model Summary

No data model change.

## Component Interactions

```mermaid
flowchart LR
    C[pnpm check] --> S[pnpm secrets]
    S --> L[pnpm lint: oxlint + tsgolint]
    L --> T[pnpm typecheck]
    T --> V[pnpm test]
    V --> M[pnpm mutate]
    F[fixFinding] -->|callModel| G[model gateway]
    G -->|failed: timeout, rate-limited, provider-error, network| U[model-unavailable, InProgress]
    G -->|failed: other categories| B[Blocked]
    R[resilience and security suites] -->|faultyDependencies, HOSTILE_INPUTS| W[discovery, triage, fix use cases]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Script change: `check` gains `pnpm lint` | `src/domain/test/req-001-toolchain.test.ts:17` asserts the exact `check` script. `src/quality-gates/test/test-req-033-secret-scan.test.ts:125` asserts that `check` starts with `pnpm secrets`, so it holds with no edit | U1 |
| Lint fix: `new Array(n)` in `fix-policy.ts:131` and `:133` | `src/domain/test/` fix-policy tests cover the change-set checks, so they must stay green | U1 |
| Lint fix: unsorted `sort()` and an unbound method | `src/application/test/test-req-028-telemetry.test.ts:228` and `src/application/test/test-req-024-fix-run.test.ts:794` | U1 |
| Behaviour change: `rate-limited` no longer blocks | `src/application/test/test-req-024-fix-run.test.ts:400` expects `model-failed` for `rate-limited`. It moves to `auth` | U2 |
| Union change: `FixFindingOutcome` gains `model-unavailable` | No test switches over every outcome kind. `none found` beyond the REQ-024 tests | U2 |
| New export lists | No test asserts the exact exports of the test-support or application index. `none found` | U2, U3, U4 |
| New test file | `vitest.config.ts` projects glob picks up new files in each component | U1, U3, U4 |

## Branch-point reads

Base: `origin/main` at 0158903.

| File | Commit read | Unit |
|------|-------------|------|
| package.json | ce58bd4 | U1 |
| pnpm-lock.yaml | ce58bd4 | U1 |
| .oxlintrc.json | new | U1 |
| src/domain/src/fix-policy.ts | 63a77f1 | U1 |
| src/domain/test/req-001-toolchain.test.ts | ce58bd4 | U1 |
| src/application/test/test-req-028-telemetry.test.ts | 0158903 | U1 |
| src/application/test/test-req-024-fix-run.test.ts | 75971aa | U1, U2 |
| src/quality-gates/test/test-req-040-lint.test.ts | new | U1 |
| src/application/src/fix-finding.ts | 75971aa | U2 |
| src/application/src/index.ts | 0158903 | U2 |
| src/test-support/src/faulty-dependencies.ts | new | U3 |
| src/test-support/src/hostile-inputs.ts | new | U4 |
| src/test-support/src/index.ts | 0158903 | U3, U4 |
| src/application/test/test-req-042-worker-resilience.test.ts | new | U3 |
| src/application/test/test-req-043-worker-security.test.ts | new | U4 |
| README.md | 0158903 | U5 |
| docs/architecture-overview.md | 0158903 | U5 |
| docs/component-registry.md | 0158903 | U5 |
| docs/dependency-graph.md | 0158903 | U5 |
| docs/decisions-index.md | 0158903 | U5 |
| docs/adr/0002-typescript-node-toolchain.md | c442bee | U5 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U2 | none | `fix-finding.ts`, the application index, and the REQ-024 test | 1 | none | none |
| U4 | none | `hostile-inputs.ts`, the test-support index, and the REQ-043 test | 1 | none | none |
| U1 | U2 | `package.json`, `pnpm-lock.yaml`, `.oxlintrc.json`, `fix-policy.ts`, the REQ-001, REQ-024, and REQ-028 tests, and the REQ-040 test | 2 | none | `pnpm-lock.yaml` |
| U3 | U2, U4 | `faulty-dependencies.ts`, the test-support index, and the REQ-042 test | 2 | none | none |
| U5 | U1, U3 | `README.md`, `docs/architecture-overview.md`, `docs/component-registry.md`, `docs/dependency-graph.md`, `docs/decisions-index.md`, ADR-0002, and component docs | 3 | it describes every unit | none |

Living docs unit: U5. U1 waits for U2, because both edit the REQ-024 test. U3 waits for U2 for its fix timeout case, and for U4 because both edit the test-support index.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-010 | `oxlint-tsgolint` 7.1.2000 reads TypeScript 7.1 projects | The lint fails to start until a bump |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
