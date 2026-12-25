# Execution Plan - fix check sandbox

**Feature:** 0000011-fix-check-sandbox
**Version:** 0.13.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-044-check-sandbox.md](requirements/req-044-check-sandbox.md) | The namespace sandbox, its limits, and the probe |
| [req-045-unprivileged-check-user.md](requirements/req-045-unprivileged-check-user.md) | The `runAs` user for a root worker |
| [req-046-sandbox-in-ci.md](requirements/req-046-sandbox-in-ci.md) | `REQUIRE_SANDBOX=1` and the AppArmor step in CI |
| [req-047-sandbox-runbook.md](requirements/req-047-sandbox-runbook.md) | The sandbox runbook and backlog 0000017 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-063 | Security | Connections that succeed from the check | 0, loopback included | REQ-044 sandbox case |
| NFR-064 | Security | Checks that run as host root | 0 | REQ-045 cases |
| NFR-065 | Performance | Sandbox time added to a `true` check | under 500 ms | Timed run in P3 |
| NFR-066 | Quality | Domain mutation score | 90 or more | StrykerJS break threshold |
| NFR-067 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |

## API Summary

No HTTP API. Package APIs are in the requirement files.

## Data Model Summary

No data model change.

## Component Interactions

```mermaid
flowchart LR
    F[fixFinding] -->|runCheck| W[GitFixWorkspace]
    W -->|root worker| S[setpriv to runAs]
    W -->|non-root worker| U[unshare: user, net, pid, ipc, uts]
    S --> U
    U --> P[prlimit: cpu, nproc, fsize, nofile]
    P --> C[check command]
    W -->|error| E[error at stage workspace, InProgress]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Behaviour change: `runCheck` refuses a root worker with no `runAs` | `src/repository/test/test-req-025-repository-adapters.test.ts:29` builds the factory with no sandbox options. Its checks run `process.execPath` and `sh` | U2 |
| Behaviour change: git commands gain `-c safe.directory` | `src/repository/test/test-req-025-repository-adapters.test.ts:64`, `:200`, `:214`, and `:227` push and read branches | U2 |
| Workflow change: `ci.yml` gains a step and an env key | `src/quality-gates/test/test-req-039-ci-pins.test.ts:13` checks action pins, and the new step uses no action. `src/quality-gates/test/test-req-033-secret-scan.test.ts:129` reads the env. `src/domain/test/req-001-toolchain.test.ts:36` reads the workflow | U3 |
| New export lists | No test asserts the exact exports of the repository index. `none found` | U1 |
| New test file | `vitest.config.ts` projects glob picks up new files in each component | U1, U2, U3 |

## Branch-point reads

Base: `origin/main` at 55adbc8.

| File | Commit read | Unit |
|------|-------------|------|
| src/repository/src/check-sandbox.ts | new | U1 |
| src/repository/src/index.ts | 63a77f1 | U1 |
| src/repository/test/test-req-044-check-sandbox.test.ts | new | U1 |
| src/repository/test/sandbox-host.ts | new | U1 |
| src/repository/src/git-workspace.ts | 63a77f1 | U2 |
| src/repository/test/test-req-025-repository-adapters.test.ts | 63a77f1 | U2 |
| src/repository/test/test-req-045-unprivileged-check-user.test.ts | new | U2 |
| .github/workflows/ci.yml | 0158903 | U3 |
| src/quality-gates/test/test-req-046-sandbox-in-ci.test.ts | new | U3 |
| docs/runbooks/fix-check-sandbox.md | new | U4 |
| docs/manifest/runbooks.yml | new | U4 |
| docs/manifest/README.md | c442bee | U4 |
| docs/architecture-overview.md | 55adbc8 | U4 |
| docs/adr/0013-content-addressed-file-evidence-store.md | 55adbc8 | U4 |
| src/repository/docs/scope.md | 75971aa | U4 |
| src/repository/docs/tech-debt.md | 55adbc8 | U4 |
| src/repository/docs/interface-contract.md | 63a77f1 | U4 |
| src/adapters/docs/scope.md | 75971aa | U4 |
| src/adapters/docs/tech-debt.md | 55adbc8 | U4 |
| src/adapters/component.yml | 55adbc8 | U4 |
| src/application/docs/scope.md | 0158903 | U4 |
| src/application/docs/tech-debt.md | 55adbc8 | U4 |
| src/model-gateway/docs/scope.md | 4ba2430 | U4 |
| src/model-gateway/component.yml | 55adbc8 | U4 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | `check-sandbox.ts`, the repository index, `sandbox-host.ts`, and the REQ-044 test | 1 | none | none |
| U3 | none | `ci.yml` and the REQ-046 test | 1 | none | none |
| U2 | U1 | `git-workspace.ts`, the REQ-025 test, and the REQ-045 test | 2 | it wires the U1 builder into the workspace | none |
| U4 | U2, U3 | the runbook, the runbooks manifest, `docs/` files, ADR-0013, and component docs | 3 | it describes every unit | none |

Living docs unit: U4. U2 waits for U1, because `runCheck` calls `sandboxCommand`.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-011 | The CI runner allows user namespaces once the AppArmor key is 0 | The sandbox cases fail in CI |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
