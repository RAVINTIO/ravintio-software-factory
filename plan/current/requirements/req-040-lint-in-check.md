---
title: "Requirement: REQ-040 - lint-in-check"
summary: "pnpm check runs oxlint with type-aware rules over src, and the lint exits 0."
status: "active"
version: "0.12.0"
---
# Requirement: REQ-040 - lint-in-check

**Feature:** 0000016-lint-and-resilience-tests
**Source:** US-039
**Priority:** must-have

## User Story

As a maintainer, I rely on `pnpm check` to lint with type-aware rules, so promise and logic errors fail the build.

## Functional Requirements

- The root `package.json` holds `oxlint` `1.99.0` and `oxlint-tsgolint` `7.1.2000` as exact dev dependencies. `pnpm-lock.yaml` locks both.
- Script `lint` is `oxlint --type-aware --deny-warnings src`.
- Script `check` is `pnpm secrets && pnpm lint && pnpm typecheck && pnpm test && pnpm mutate`.
- `.oxlintrc.json` at the root:
  - It lists the plugins `typescript`, `unicorn`, `oxc`, and `import`.
  - It sets the `correctness` category to `error`.
  - It sets these rules to `error`: `typescript/no-floating-promises`, `typescript/no-misused-promises`, and `typescript/await-thenable`.
  - It also sets `typescript/require-array-sort-compare`, `typescript/unbound-method`, and `unicorn/no-new-array` to `error`.
  - It ignores `node_modules`, `.stryker-tmp`, and `reports`.
- The code holds no `oxlint-disable` comment.
- The run fixes the four findings of the trial run, in `fix-policy.ts` and two tests.

`src/quality-gates/test/test-req-040-lint.test.ts` reads `package.json` and `.oxlintrc.json`, and runs the linter.

## Acceptance Criteria

- [ ] AC-1: the check runs the linter
  - Given the root `package.json`
  - When the test reads its scripts and dev dependencies
  - Then `check` runs `pnpm lint` after `pnpm secrets` and before `pnpm typecheck`
  - And `lint` runs `oxlint --type-aware --deny-warnings src`, with both packages at exact versions
- [ ] AC-2: the config turns on the rules
  - Given `.oxlintrc.json`
  - When the test reads it
  - Then it finds the four plugins, `correctness` at `error`, the six named rules at `error`, and the three ignore patterns
- [ ] AC-3: the code passes and a floating promise fails
  - Given `src`, and a scratch file outside the repository with a floating promise
  - When the test runs the lint on each
  - Then `src` exits 0, and the scratch file exits non-zero with `no-floating-promises` in the output
