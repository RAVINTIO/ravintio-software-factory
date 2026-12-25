---
title: "Feature Brief - lint and resilience tests"
summary: "oxlint with type-aware rules joins the check, a transient model failure keeps a fix in progress, and fault and hostile-input suites cover each worker."
status: "approved"
version: "0.12.0"
---
# Feature Brief - lint and resilience tests

**Feature ID:** 0000016-lint-and-resilience-tests

## Business Goal

Brief section 12 asks for static checks, resilience tests, and security tests for each worker. No linter runs today, because typescript-eslint does not support TypeScript 7. The fix worker also blocks a finding for good when a model call times out, though a later run could finish the work. Maintainers and operators carry these gaps.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Lint in the check | As a maintainer, I rely on `pnpm check` to lint with type-aware rules, so promise and logic errors fail the build | must-have | 1 |
| Transient model failures | As an operator, I rely on a fix that a transient model failure leaves in progress, so a later run can finish it | must-have | 1 |
| Worker resilience suite | As a maintainer, I rely on fault tests for each worker, so crashes, duplicates, and partial evidence lose no work | must-have | 1 |
| Worker security suite | As a security reviewer, I rely on hostile-input tests for each worker, so an injected instruction gains no power | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| application | component-pack | existing | `fixFinding` keeps a finding InProgress after a transient model failure |
| test-support | component-pack | existing | Adds a fault-injection helper and a hostile-input set |
| domain | component-pack | existing | Fixes the two lint findings in `fix-policy.ts` |
| quality-gates | component-pack | existing | Tests that `pnpm check` runs the linter |
| every other component | component-pack | existing | Docs drop the ESLint deferral |

### Data Ownership

No data store changes.

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Lint | oxlint 1.99.0 with `oxlint-tsgolint` 7.1.2000 for type-aware rules |
| Testing | Vitest 5, StrykerJS 10 |
| Build target | local |

## Scope Boundaries

### In Scope
- `pnpm lint` runs oxlint with type-aware rules over `src`, and `pnpm check` runs it after the secret scan.
- Every correctness rule and the promise rules fail the check.
- `fixFinding` returns `model-unavailable` for a timeout, a rate limit, a provider error, or a network error. The finding stays InProgress.
- A fault helper in test-support, and a resilience suite for the discovery, triage, and fix workers.
- A hostile-input set in test-support, and a security suite for the same workers.

### Out of Scope
- ESLint with typescript-eslint. It declares no TypeScript 7 support.
- Style rules from the `vitest` plugin and the `suspicious` category. Most of their findings flag test helpers that hold the assertion.
- A retry inside one model call. The gateway keeps `maxRetries: 0`, so the spend check sees each attempt.

### Deferred
- The worker runtime and the operator CLI: row 14.
- Runbooks and alert rules: row 15.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Lint time | `pnpm lint` ends in under 10 seconds on the CI runner | CI job log |
| Lint result | 0 errors and 0 warnings on `src` | `pnpm lint` exit code |
| Mutation | domain 90 or more, application 80 or more | `pnpm mutate` |

## Scenario Paths

**Happy path:**
A maintainer runs `pnpm check`. The secret scan passes, then oxlint reports 0 findings, then the tests and mutation run.

**First-run path:**
A fresh clone runs `pnpm install --frozen-lockfile`. The lockfile installs the oxlint binaries for the platform, so `pnpm lint` needs no other tool.

**Error / sad path:**
A floating promise fails `pnpm lint`, and the check stops. A model timeout during a fix gives `model-unavailable`. The finding stays InProgress, and the lease goes free.

**Cross-session continuity:**
A finding that a transient failure left InProgress stays fixable. The next `fixFinding` run with a free lease tries it again.

## Acceptance Criteria

- AC-1: `pnpm check` runs `pnpm lint`, and `pnpm lint` exits 0 on `src` with type-aware rules on.
- AC-2: a transient model failure in `fixFinding` gives `model-unavailable`, keeps InProgress, and frees the lease. An auth failure still blocks.
- AC-3: the resilience and security suites run for the discovery, triage, and fix workers in `pnpm test`.
