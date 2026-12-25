---
title: "Scope - lint and resilience tests"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.12.0"
---
# Scope - lint and resilience tests

**Feature:** 0000016-lint-and-resilience-tests
**Version:** 0.12.0

## In Scope
- oxlint and `oxlint-tsgolint` as root dev dependencies, `.oxlintrc.json`, the `lint` script, and `pnpm lint` in `pnpm check` (REQ-040).
- Fixes for the four findings of the trial run (REQ-040).
- `TRANSIENT_MODEL_FAILURES` and the `model-unavailable` outcome of `fixFinding` (REQ-041).
- `faultyDependencies` and the worker resilience suite (REQ-042).
- `HOSTILE_INPUTS` and the worker security suite (REQ-043).
- Docs that drop the ESLint deferral in every component.

## Out of Scope
- ESLint with typescript-eslint, which declares no TypeScript 7 support.
- The `vitest` plugin and the `suspicious` category of oxlint.
- A retry inside one model call.

## Deferred
- The worker runtime and the operator CLI: row 14. Until then the suites drive the use cases with fakes.
- Runbooks and alert rules: row 15. Until then an operator reads repeated transient failures from the `ModelCall` records.
