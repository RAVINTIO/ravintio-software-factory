---
title: "Requirement: REQ-006 - lease-use-cases"
summary: "Use cases that acquire, renew, and release work leases through a LeaseStore port."
status: "active"
version: "0.2.0"
---
# Requirement: REQ-006 - lease-use-cases

**Feature:** 0000002-durable-workflow-store
**Source:** US-005
**Priority:** must-have

## User Story

As a worker, I acquire, renew, and release a lease, so that my claim on a finding is explicit and expires.

## Functional Requirements
- `src/application` adds the `LeaseStore` port with `get(findingId)`, `put(lease, expectedToken)`, and `remove(findingId, token)`.
- `put` with `expectedToken` null succeeds only when no lease row exists. Otherwise it succeeds only when the stored token equals `expectedToken`. A failed `put` returns `conflict`.
- `Dependencies` gains `leases: LeaseStore`.
- `acquireLease(deps, { findingId, holder, ttlSeconds })` returns `not-found` for an unknown finding. Otherwise it applies `decideLease` with the clock time and a token from `ids.next()`.
- A granted decision writes through `put`, guarded by the token read before. A lost race returns `conflict`.
- `releaseLease(deps, { findingId, token })` returns `released` when the token matches, and `not-holder` otherwise.
- `src/test-support` adds `InMemoryLeaseStore`, and `fakeDependencies()` includes it.

## Acceptance Criteria
- [ ] AC-1: acquire and renew
  - Given a stored finding with no lease
  - When holder A acquires for 60 seconds and then acquires again
  - Then both calls return `acquired`, the second with the same token and a later expiry
- [ ] AC-2: another holder waits until expiry
  - Given holder A holds a live lease
  - When holder B acquires before and after the expiry
  - Then B gets `held` first and `acquired` after the expiry
- [ ] AC-3: release needs the token
  - Given holder A holds a lease with token T
  - When a caller releases with a wrong token, and then with T
  - Then the first returns `not-holder` and keeps the lease, and the second returns `released`

## Dependencies
- REQ-005 for `decideLease`.
