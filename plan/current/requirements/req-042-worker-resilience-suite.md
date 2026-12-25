---
title: "Requirement: REQ-042 - worker-resilience-suite"
summary: "test-support exports faultyDependencies, and a resilience suite covers the discovery, triage, and fix workers."
status: "active"
version: "0.12.0"
---
# Requirement: REQ-042 - worker-resilience-suite

**Feature:** 0000016-lint-and-resilience-tests
**Source:** US-041
**Priority:** must-have

## User Story

As a maintainer, I rely on fault tests for each worker, so crashes, duplicates, and partial evidence lose no work.

## Functional Requirements

`src/test-support/src/faulty-dependencies.ts` exports `faultyDependencies(base, faults)` and the type `Fault`.

- A `Fault` names a `port` of `Dependencies`, a `method`, an `onCall` number from 1, and an effect.
- The effect is `{ throws: Error }` or `{ returns: unknown }`. A `returns` effect resolves to the value.
- The fault fires on that call only. Every other call passes to the base port with its arguments.
- The result holds `deps`, the wrapped `Dependencies`, and `calls(port, method)`, the count of calls to that method.
- An unknown port or method throws `Error` with `unknown fault target {port}.{method}` when the helper builds.
- The test-support index exports both names.

`src/application/test/test-req-042-worker-resilience.test.ts` covers each worker:

- Discovery: a journey timeout records the partial observation, and a store write that throws on the first call leaves no half-made finding.
- Triage: a duplicate delivery of one step makes one decision. A crash after its own claim resumes on replay and records one decision.
- `triageFinding` resumes a Triaging finding when the store holds its `triage:claim:{findingId}` outcome and no decision exists (ADR-0038).
- Fix: a model timeout keeps InProgress, a pull request create that throws frees the lease, and a replay reuses the open pull request.

## Acceptance Criteria

- [ ] AC-1: a fault fires once on its call
  - Given `faultyDependencies` with a `throws` fault on `store.commit` at call 2
  - When the caller calls `store.commit` three times
  - Then the first and third calls reach the base store, the second throws, and `calls("store", "commit")` gives 3
- [ ] AC-2: a bad target fails at build
  - Given a fault on port `store` and method `missing`
  - When `faultyDependencies` builds
  - Then it throws with `unknown fault target store.missing`
- [ ] AC-3: each worker loses no work
  - Given the discovery, triage, and fix cases above
  - When each runs with its fault
  - Then the worker's stored state matches the case, with no duplicate finding, decision, or pull request
