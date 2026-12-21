# Execution Plan - browser-evidence-capture

**Feature:** 0000004-browser-evidence-capture
**Version:** 0.4.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-011-redaction-rules.md](requirements/req-011-redaction-rules.md) | Pure redaction of text, URLs, and headers |
| [req-012-observation-record.md](requirements/req-012-observation-record.md) | Evidence bounds, stores, the observation use case, and migration 0003 |
| [req-013-browser-journey.md](requirements/req-013-browser-journey.md) | Playwright journey runner and the discovery use case |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-014 | Security | Secrets in stored evidence | 0 matches of each fixture secret | Unit and integration tests |
| NFR-015 | Security | Requests to hosts outside the entry list | 0 reach the network | Browser test with a blocked host |
| NFR-016 | Performance | One fixture journey in Chromium | under 15 s | Browser test timeout |
| NFR-017 | Quality | Domain mutation score | 90 or more | StrykerJS break threshold |
| NFR-018 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |
| NFR-019 | Capacity | Evidence per observation | 50 lines per list, 2,048 chars per text, 2,000,000-byte screenshot | Unit test |

## API Summary

No HTTP API. Package APIs are in the requirement files.

## Data Model Summary

The full shape is in `src/application/docs/data-contract.md`.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Observation | application | id, selectionId, outcome, startedAt | names one CoverageSelection |
| Evidence file | application | SHA-256 digest | named by Observation artefacts |

## Component Interactions

```mermaid
flowchart LR
    A[application runDiscovery] -->|JourneyRunner| B[browser]
    B -->|Chromium| S[allowed host]
    A -->|redact and bound| D[domain]
    A -->|EvidenceStore| F[adapters file store]
    A -->|ObservationStore| P[adapters PostgreSQL]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change: `Dependencies` gains `evidence`, `observations`, and `journeys` | `src/application/test/test-req-003-transition-use-case.test.ts`, `test-req-004-demo-walk.test.ts`, `test-req-006-lease-use-cases.test.ts`, `test-req-010-select-next-coverage.test.ts` (all call `fakeDependencies`) | U2 |
| New migration file | `src/adapters/test/test-req-007-postgres-adapters.test.ts` counts `.sql` files against `schema_migrations` | U2 |
| CI workflow change: Chromium install step | `src/domain/test/req-001-toolchain.test.ts` reads `ci.yml` | U3 |
| New test file | `vitest.config.ts` projects glob picks up new files in each component | U1, U2, U3 |

## Branch-point reads

Base: `origin/main` at c75d7b2.

| File | Commit read | Unit |
|------|-------------|------|
| src/domain/src/index.ts | c75d7b2 | U1 |
| src/domain/src/redaction.ts | new | U1 |
| src/domain/src/evidence.ts | new | U2 |
| src/application/src/ports.ts | c75d7b2 | U2 |
| src/application/src/index.ts | c75d7b2 | U2 |
| src/application/src/observations.ts | new | U2 |
| src/test-support/src/index.ts | c75d7b2 | U2 |
| src/test-support/src/fake-dependencies.ts | c75d7b2 | U2 |
| src/test-support/src/contracts.ts | c75d7b2 | U2 |
| src/adapters/src/index.ts | c75d7b2 | U2 |
| src/adapters/migrations/0003-observations.sql | new | U2 |
| src/browser/ | new | U3 |
| src/application/src/discovery.ts | new | U3 |
| .github/workflows/ci.yml | eefa702 | U3 |
| package.json | c75d7b2 | U3 |
| pnpm-workspace.yaml | c442bee | U3 |
| docs/architecture-overview.md | c75d7b2 | U4 |
| docs/component-registry.md | c75d7b2 | U4 |
| docs/dependency-graph.md | c75d7b2 | U4 |
| docs/decisions-index.md | c75d7b2 | U4 |
| README.md | c75d7b2 | U4 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | `src/domain/src/redaction.ts`, domain index, domain test | 1 | U2 calls its rules | none |
| U2 | U1 | domain evidence bounds, application observation use case and ports, test-support fakes and contracts, adapters stores and migration | 2 | U3 calls its use case | PostgreSQL test database |
| U3 | U2 | `src/browser/`, application discovery use case, CI workflow, root manifests, lockfile | 3 | none | `pnpm-lock.yaml` |
| U4 | U2 | `docs/architecture-overview.md`, `docs/component-registry.md`, `docs/dependency-graph.md`, `docs/decisions-index.md`, component docs, README | 3 | none | none |

Living docs unit: U4.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-002 | Staging sites serve HTTPS on the first allowed host | The start URL needs a scheme field in the catalogue |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
