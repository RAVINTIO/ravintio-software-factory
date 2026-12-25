---
title: "Discovery - 0000016-lint-and-resilience-tests"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000016-lint-and-resilience-tests

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000015-denial-limits-and-ci-pins-2026-12-25/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main 0158903 after PR #11 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.11.0`. Next minor: `0.12.0`.
- Prior features: rows 1 to 11 shipped the workflow core, discovery, triage, the model gateway, the fixer, worker controls, hardening, operator identity, and denial limits.
- Constraining ADRs:
  - ADR-0002: the TypeScript and Node toolchain. ESLint waited for plugin support of new TypeScript majors.
  - ADR-0020: the gateway records one `ModelCall` for each call, with a failure category.
  - ADR-0024: worker controls, checkpoints, and replay.
  - ADR-0031: a spend denial keeps a fix in InProgress.
- typescript-eslint 8.77.0, its latest release on 21 Dec 2026, declares `typescript >=4.8.4 <6.1.0`. The repository runs TypeScript 7.1.2.
- oxlint 1.99.0 parses TypeScript itself. `oxlint-tsgolint` 7.1.2000 runs its type-aware rules on TypeScript 7.
- A trial run of oxlint with type-aware rules over `src` took under 1 second. Its correctness rules and the promise rules found 4 problems. The `vitest` plugin found 30 more, most of them tests whose helper holds the assertion.
- `fixFinding` blocks a finding on every failed model call. Blocked is terminal. A provider timeout, rate limit, provider error, or network error is transient, so a block loses work that a retry could finish.
- Triage calls no model. Only the fix worker does.
- Brief section 12 lists resilience tests for retries, timeouts, throttling, duplicate delivery, worker crashes, and partial evidence. It lists security tests for prompt injection, credential leakage, unauthorised tool calls, and state-transition bypasses.
- Backlog entry 0000017 lists stale row 8 deferrals in component docs.
- No repo instructions exist under `ravintio-overrides/instructions/`.

## Release sizing

`product.yml` sets no `releaseSize`, so the budget is 8 points.

| Candidate | Class | Points | Row |
|-----------|-------|--------|-----|
| oxlint in the check | M | 2 | 12 |
| Transient model failures keep a fix in progress | M | 2 | 12 |
| Resilience tests for each worker | M | 2 | 12 |
| Security tests for each worker | M | 2 | 12 |
| Stale row 8 deferrals, backlog 0000017 | S | 1 | later |

Row 12 holds 8 points. Backlog entry 0000017 stays open.

## Backlog

- 0000017: stale row 8 deferrals. Left open, because the budget is full.
