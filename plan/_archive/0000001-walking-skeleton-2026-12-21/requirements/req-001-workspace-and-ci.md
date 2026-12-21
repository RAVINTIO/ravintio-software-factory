---
title: "Requirement: REQ-001 - workspace-and-ci"
summary: "A pnpm workspace with strict TypeScript, Vitest, StrykerJS, and a CI job that runs one check command."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-001 - workspace-and-ci

**Feature:** 0000001-walking-skeleton
**Source:** US-001
**Priority:** must-have

## User Story

As a maintainer, I run one check command, so that every change gets type checks, tests, and mutation gates.

## Functional Requirements
- The root `package.json` pins Node 26 in `engines` and pnpm 12 in `packageManager`.
- `pnpm-workspace.yaml` lists `src/*` as workspace packages, and `pnpm-lock.yaml` locks every dependency.
- `tsconfig.json` enables `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, and `erasableSyntaxOnly`.
- `pnpm check` runs `typecheck`, then `test`, then `mutate`, and stops at the first failure.
- Each tested component holds a `stryker.config.json` with a `break` threshold. Domain uses 90 and application uses 80.
- `.github/workflows/ci.yml` runs `pnpm install --frozen-lockfile` and `pnpm check` on Node 26 for each pull request.

## Acceptance Criteria
- [ ] AC-1: check passes on a clean tree
  - Given a fresh clone with Node 26 and pnpm 12
  - When the maintainer runs `pnpm install --frozen-lockfile` and then `pnpm check`
  - Then both commands exit 0
- [ ] AC-2: mutation gate fails below threshold
  - Given a component whose mutation score falls below its `break` threshold
  - When `pnpm mutate` runs
  - Then the command exits with a non-zero code
- [ ] AC-3: CI runs the check
  - Given a pull request against `main`
  - When GitHub Actions runs the `ci` workflow
  - Then the `check` job runs `pnpm check` and its result gates the pull request

## Dependencies
- None
