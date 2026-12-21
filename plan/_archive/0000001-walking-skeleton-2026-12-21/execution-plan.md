# Execution Plan - walking-skeleton

> Every requirement must be traceable to a user story or acceptance criterion.

**Feature:** 0000001-walking-skeleton
**Version:** 0.1.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-001-workspace-and-ci.md](requirements/req-001-workspace-and-ci.md) | Workspace, check command, and CI job |
| [req-002-finding-state-machine.md](requirements/req-002-finding-state-machine.md) | Pure state machine with role authority and frozen events |
| [req-003-transition-use-case.md](requirements/req-003-transition-use-case.md) | Use cases with concurrency, idempotency, and security events |
| [req-004-demo-walk.md](requirements/req-004-demo-walk.md) | Demo walk from Candidate to PrOpen |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Quality | Domain mutation score | 90 or more | StrykerJS `break` threshold |
| NFR-002 | Quality | Application mutation score | 80 or more | StrykerJS `break` threshold |
| NFR-003 | Operability | CI check job duration | under 10 minutes | GitHub Actions job time |
| NFR-004 | Security | Domain dependency surface | 0 runtime dependencies | `dependencies` in `src/domain/package.json` is empty |

## API Summary

No HTTP API in this row. The package API is in the requirement files.

## Data Model Summary

The full shape is in `src/application/docs/data-contract.md`.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Finding | application | id, state, version | has many TransitionEvent |
| TransitionEvent | application | findingId, sequence, role, fromState, toState | belongs to Finding |
| IdempotencyRecord | application | key, outcome | none |

## Component Interactions

```mermaid
flowchart LR
    D[demo] -->|call| A[application use cases]
    A -->|decideTransition| M[domain]
    A -->|port| S[test-support fakes]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| New test file | none found. `vitest.config.ts` projects glob `src/*` picks up `src/*/test/**/*.test.ts` | U2, U3, U4 |
| Workflow job or step edit | none found. `ci.yml` is new, and no test greps it | U1 |
| Public interface change | none found. No prior code exists | U2, U3 |

## Branch-point reads

| File | Commit read | Unit |
|------|-------------|------|
| package.json | new | U1 |
| pnpm-workspace.yaml | new | U1 |
| pnpm-lock.yaml | new | U1 |
| tsconfig.json | new | U1 |
| vitest.config.ts | new | U1 |
| .github/workflows/ci.yml | new | U1 |
| src/domain/package.json | new | U1 |
| src/application/package.json | new | U1 |
| src/test-support/package.json | new | U1 |
| src/domain/src/ | new | U2 |
| src/application/src/ | new | U3 |
| src/test-support/src/ | new | U3 |
| src/application/src/demo.ts | new | U4 |
| README.md | c87d4bb | U5 |
| docs/architecture-overview.md | new | U5 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | root config, `ci.yml`, component `package.json` and `stryker.config.json` | 1 | Every later unit needs the toolchain | pnpm-lock.yaml |
| U2 | U1 | `src/domain/src/`, `src/domain/test/` | 2 | none | none |
| U5 | U1 | `README.md`, `docs/architecture-overview.md`, `docs/manifest/architecture-overview.yml`, `src/*/docs/README.md` | 2 | none | none |
| U3 | U2 | `src/application/src/`, `src/test-support/src/`, tests | 3 | Needs the domain types from U2 | none |
| U4 | U3 | `src/application/src/demo.ts`, demo test, root `demo` script | 4 | Needs the use cases from U3 | none |

Living docs unit: U5.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | Node 26 runs TypeScript sources with type stripping and no flag | Each component needs a `tsc` build step |
| A-002 | StrykerJS 10 runs on Vitest 5 | Pin an older Vitest |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
