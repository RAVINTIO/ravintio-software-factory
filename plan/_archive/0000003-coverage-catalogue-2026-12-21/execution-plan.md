# Execution Plan - coverage-catalogue

**Feature:** 0000003-coverage-catalogue
**Version:** 0.3.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-008-catalogue-validation.md](requirements/req-008-catalogue-validation.md) | Catalogue parser, host check, and `catalogue:check` |
| [req-009-selection-policy.md](requirements/req-009-selection-policy.md) | Pure selection rule with rationale |
| [req-010-selection-record.md](requirements/req-010-selection-record.md) | Selection use case, port, stores, and migration 0002 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-010 | Performance | One selection over 500 entries with 9 combinations each | under 20 ms | Unit test timing |
| NFR-011 | Quality | Domain mutation score | 90 or more | StrykerJS break threshold |
| NFR-012 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |
| NFR-013 | Security | Host check | 0 accepted URLs outside the listed hosts in the test table | Unit test |

## API Summary

No HTTP API. Package APIs are in the requirement files. `pnpm catalogue:check {file}` exits 0 or 1.

## Data Model Summary

The full shape is in `src/application/docs/data-contract.md`.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Catalogue | coverage owner, read by domain | version, entries | has many CoverageEntry |
| CoverageSelection | application | id, entryId, viewport, browser, selectedAt | names one CoverageEntry |

## Component Interactions

```mermaid
flowchart LR
    C[catalogue JSON] -->|parseCatalogue| D[domain]
    A[application selectNextCoverage] -->|selectCoverage| D
    A -->|CoverageSelectionStore| P[adapters]
    P -->|SQL| DB[(PostgreSQL)]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change: `Dependencies` gains `coverage` | `src/application/test/test-req-003-transition-use-case.test.ts`, `src/application/test/test-req-004-demo-walk.test.ts`, `src/application/test/test-req-006-lease-use-cases.test.ts` (all call `fakeDependencies`) | U3 |
| New migration file | `src/adapters/test/test-req-007-postgres-adapters.test.ts` counts `.sql` files against `schema_migrations` | U3 |
| New test file | `vitest.config.ts` projects glob picks up new files in each component | U1, U2, U3 |

## Branch-point reads

| File | Commit read | Unit |
|------|-------------|------|
| src/domain/src/index.ts | eefa702 | U1 |
| src/domain/src/catalogue.ts | new | U1 |
| src/application/src/catalogue-check.ts | new | U1 |
| src/test-support/fixtures/coverage-catalogue.example.json | new | U1 |
| package.json | c442bee | U1 |
| src/domain/src/selection.ts | new | U2 |
| src/application/src/ports.ts | eefa702 | U3 |
| src/application/src/index.ts | eefa702 | U3 |
| src/application/src/coverage.ts | new | U3 |
| src/test-support/src/index.ts | eefa702 | U3 |
| src/test-support/src/fake-dependencies.ts | eefa702 | U3 |
| src/test-support/src/contracts.ts | eefa702 | U3 |
| src/adapters/src/index.ts | eefa702 | U3 |
| src/adapters/migrations/0002-coverage-selections.sql | new | U3 |
| docs/architecture-overview.md | eefa702 | U4 |
| docs/component-registry.md | eefa702 | U4 |
| docs/dependency-graph.md | eefa702 | U4 |
| docs/decisions-index.md | eefa702 | U4 |
| README.md | eefa702 | U4 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | `src/domain/src/catalogue.ts`, domain index, `catalogue-check.ts`, the example catalogue, root `package.json` | 1 | U2 imports its types | none |
| U2 | U1 | `src/domain/src/selection.ts`, domain index, domain test | 2 | U3 calls its rule | none |
| U3 | U2 | application coverage use case and port, test-support store and contract, adapters store and migration | 3 | none | none |
| U4 | U2 | `docs/architecture-overview.md`, `docs/component-registry.md`, `docs/dependency-graph.md`, `docs/decisions-index.md`, component docs, README | 3 | none | none |

Living docs unit: U4.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | Discovery runs hourly or slower, so whole-hour staleness is precise enough | Two close runs pick the same combination |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
