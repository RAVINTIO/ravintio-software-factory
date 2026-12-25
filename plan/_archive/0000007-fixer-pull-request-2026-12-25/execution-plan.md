# Execution Plan - fixer-pull-request

**Feature:** 0000007-fixer-pull-request
**Version:** 0.7.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-022-fix-policy.md](requirements/req-022-fix-policy.md) | The fix prompt, the change policy, the proof rule, and the branch name |
| [req-023-pull-request-body.md](requirements/req-023-pull-request-body.md) | The pull request title and body |
| [req-024-fix-run.md](requirements/req-024-fix-run.md) | `fixFinding`, both ports, and both fakes |
| [req-025-repository-adapters.md](requirements/req-025-repository-adapters.md) | The `repository` component with the git workspace and the GitHub host |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-032 | Quality | Domain mutation score | 90 or more | StrykerJS break threshold |
| NFR-033 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |
| NFR-034 | Security | Check environment | only `PATH`, `HOME`, and `CI` | Adapter test |
| NFR-035 | Resource | Check run | stops at the configured timeout, output cut at 20,000 characters | Adapter test |
| NFR-036 | Reliability | Pull requests per finding after any retry | at most 1 | Use case test |
| NFR-037 | Size | Changed lines per proposal | at most 300 | Unit test |

## API Summary

No HTTP API of its own. The host adapter calls two GitHub REST endpoints. Package APIs are in the requirement files.

## Data Model Summary

No new table. The PrOpen transition event holds the pull request reference as `pr:{url}`.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Transition event | application | findingId, toState, evidenceRefs | PrOpen names one pull request |
| Pull request | the host | number, url, branch | one per finding |

## Component Interactions

```mermaid
flowchart LR
    F[fixFinding] -->|checkChangeSet, decideRegressionProof, renderPullRequest| D[domain]
    F -->|callModel| M[model gateway]
    F -->|JourneyRunner| B[browser]
    F -->|FixWorkspaceFactory, PullRequestHost| R[repository]
    R -->|git| G[(non-production repository)]
    R -->|REST| H[host API]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change: `Dependencies` gains `workspaces` and `pullRequests` | `src/application/test/test-req-003-transition-use-case.test.ts`, `test-req-004-demo-walk.test.ts`, `test-req-006-lease-use-cases.test.ts`, `test-req-010-select-next-coverage.test.ts`, `test-req-012-record-observation.test.ts`, `test-req-013-run-discovery.test.ts`, `test-req-016-candidate-signals.test.ts`, `test-req-017-triage-run.test.ts`, `test-req-020-model-call.test.ts`, and two test-support tests (all call `fakeDependencies`) | U3 |
| New migration file | none found | none |
| New component | root `vitest.config.ts` projects glob picks up `src/repository/vitest.config.ts` | U4 |
| New test file | `vitest.config.ts` projects glob picks up new files in each component | U1, U2, U3, U4 |

## Branch-point reads

Base: `origin/main` at 4ba2430.

| File | Commit read | Unit |
|------|-------------|------|
| src/domain/src/index.ts | 4ba2430 | U1, U2 |
| src/domain/src/fix-policy.ts | new | U1 |
| src/domain/src/pull-request.ts | new | U2 |
| src/application/src/ports.ts | 4ba2430 | U3 |
| src/application/src/index.ts | 4ba2430 | U3 |
| src/application/src/fix-finding.ts | new | U3 |
| src/test-support/src/index.ts | 4ba2430 | U3 |
| src/test-support/src/fake-dependencies.ts | 4ba2430 | U3 |
| src/repository/src/git-workspace.ts | new | U4 |
| src/repository/src/github-host.ts | new | U4 |
| pnpm-lock.yaml | 4ba2430 | U4 |
| docs/architecture-overview.md | 4ba2430 | U5 |
| docs/component-registry.md | 4ba2430 | U5 |
| docs/dependency-graph.md | 4ba2430 | U5 |
| docs/decisions-index.md | 4ba2430 | U5 |
| README.md | 4ba2430 | U5 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | `src/domain/src/fix-policy.ts`, domain index, domain test | 1 | U2 writes the same domain index | none |
| U2 | U1 | `src/domain/src/pull-request.ts`, domain index, domain test | 2 | U3 calls its renderer | none |
| U3 | U1, U2 | fix ports, `fixFinding`, both fakes | 3 | U4 implements its ports | none |
| U4 | U3 | `src/repository/`, `pnpm-lock.yaml` | 4 | U5 documents the new component | `pnpm-lock.yaml` |
| U5 | U4 | `docs/architecture-overview.md`, `docs/component-registry.md`, `docs/dependency-graph.md`, `docs/decisions-index.md`, component docs, README | 5 | it describes every unit | none |

Living docs unit: U5.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-005 | A local bare repository and a local REST server test the adapters fairly | A live host refuses a field the fake accepts |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
