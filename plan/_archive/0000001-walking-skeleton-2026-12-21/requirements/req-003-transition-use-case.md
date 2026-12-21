---
title: "Requirement: REQ-003 - transition-use-case"
summary: "Use cases that apply domain decisions through ports with optimistic concurrency, idempotency, and security events."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-003 - transition-use-case

**Feature:** 0000001-walking-skeleton
**Source:** US-003
**Priority:** must-have

## User Story

As a reviewer, I run a demo that records each transition through fakes, so that I see who acted and why.

## Functional Requirements
- `src/application` defines the ports `FindingStore`, `Clock`, `IdGenerator`, and `SecurityEventSink`.
- `FindingStore.commit` saves the next finding and appends its event in one step. It fails with a conflict when the stored version differs from the expected one.
- `FindingStore` records each idempotency key with the outcome it produced.
- `recordCandidate` and `transitionFinding` take an idempotency key. `transitionFinding` also takes an expected version.
- A repeated idempotency key returns the first outcome and writes nothing.
- A `role-not-authorised` rejection sends one security event to the sink. The event holds actor, role, finding id, target, and correlation id.
- `src/test-support` implements every port with deterministic fakes: an in-memory store, a fixed clock, sequential ids, and a recording sink.

## Acceptance Criteria
- [ ] AC-1: stale version fails with a conflict
  - Given a stored finding at version 2
  - When a caller requests a transition with expected version 1
  - Then the use case returns `version-conflict` and the store holds the same events
- [ ] AC-2: repeated idempotency key replays
  - Given a transition that succeeded with key K
  - When a caller repeats the request with key K
  - Then the use case returns the first outcome and the store holds no new event
- [ ] AC-3: role denial reaches the sink
  - Given a finding in Ready
  - When the triage role requests InProgress
  - Then the use case returns `role-not-authorised`, the sink holds one event, and the store holds no new event

## Dependencies
- REQ-002 for domain decisions.
