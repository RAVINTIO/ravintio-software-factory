---
title: "ADR 0035: oxlint with type-aware rules runs in the check"
summary: "pnpm check runs oxlint with oxlint-tsgolint over src, because typescript-eslint declares no TypeScript 7 support."
status: "accepted"
component: "quality-gates"
version: "0.12.0"
---
# ADR-0035 - oxlint with type-aware rules runs in the check

**Feature:** 0000016-lint-and-resilience-tests
**Component:** quality-gates
**Decided by:** agent
**Date:** 2026-12-25T13:02:25Z

## Context

ADR-0002 put ESLint off until its TypeScript plugin supports TypeScript 7. typescript-eslint 8.77.0, the latest release on December 21, 2026, still declares `typescript >=4.8.4 <6.1.0`. The repository runs TypeScript 7.1.2. Brief section 12 asks for static checks, and the north star asks for current, stable, locked tools.

## Decision

- Root dev dependencies `oxlint` 1.99.0 and `oxlint-tsgolint` 7.1.2000, pinned exactly and locked.
- `.oxlintrc.json` turns on the `typescript`, `unicorn`, `oxc`, and `import` plugins, with the `correctness` category as errors.
- Six more rules fail as errors. Three are the promise rules `no-floating-promises`, `no-misused-promises`, and `await-thenable`.
- The other three are `require-array-sort-compare`, `unbound-method`, and `unicorn/no-new-array`.
- `pnpm lint` runs `oxlint --type-aware --deny-warnings src`. `pnpm check` runs it after the secret scan.
- The code holds no disable comment.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| ESLint with typescript-eslint and a peer override | The common choice | The plugin declares no TypeScript 7 support, and its parser reads the TypeScript 6 API | It breaks the rule of stable, supported tools |
| ESLint with no type-aware rules | Supported for plain syntax | No promise rules, which catch an unawaited guard | The promise rules carry most of the value |
| Biome | One tool for lint and format | Its type-aware rules cover less than tsgolint | oxlint runs the typescript-eslint rule set on TypeScript 7 |
| Turn on the `suspicious` category and the `vitest` plugin | More checks | 77 findings, most on test helpers that hold the assertion | Style churn with no defect found in the trial |

## Consequences

**Positive:**
- A floating promise or a misused promise fails the check.
- The lint runs in under 1 second over `src`.

**Negative:**
- `oxlint-tsgolint` must keep step with TypeScript. A TypeScript bump needs a lint run before it merges.
- The rule set differs from ESLint's defaults, so a contributor who knows ESLint reads the config first.
