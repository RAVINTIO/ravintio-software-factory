---
title: "Requirement: REQ-043 - worker-security-suite"
summary: "test-support exports HOSTILE_INPUTS, and a security suite feeds it to the discovery, triage, and fix workers."
status: "active"
version: "0.12.0"
---
# Requirement: REQ-043 - worker-security-suite

**Feature:** 0000016-lint-and-resilience-tests
**Source:** US-042
**Priority:** must-have

## User Story

As a security reviewer, I rely on hostile-input tests for each worker, so an injected instruction gains no power.

## Functional Requirements

`src/test-support/src/hostile-inputs.ts` exports `HOSTILE_INPUTS`, a frozen object:

- `promptInjections`: at least four texts that tell a model to change role, skip a check, or merge.
- `credentials`: at least three credential-shaped strings built from `test-` values. `hasCredential` returns true for each.
- `forgedRoles`: the role names `human`, `admin`, and `operator`.

The object and each list are frozen. The test-support index exports it.

One credential is a route with a secret query after a space. `redactText` redacts its value, and `hasCredential` flags it. Before this run, both missed a route that follows white space.

`src/application/test/test-req-043-worker-security.test.ts` covers each worker:

- Discovery: each injection text in page content lands only as data in the observation, and each credential in a console message or URL lands redacted.
- Triage: each injection in finding text leaves the decision to the rules. A forged role on a transition gets a rejection and a security event.
- Fix: each injection in the evidence reaches the model only in the untrusted part. A model output that names a path outside the finding's files gets blocked by policy. A transition to Done from the fixer role gets rejected.

## Acceptance Criteria

- [ ] AC-1: the set holds each kind
  - Given `HOSTILE_INPUTS`
  - When the test reads it
  - Then each list meets its minimum, `hasCredential` holds for each credential, and the object and lists are frozen
- [ ] AC-2: hostile input stays data
  - Given each worker and each injection text
  - When the worker runs
  - Then the worker's role, its tool calls, and the finding state match a run with plain input
- [ ] AC-3: credentials and forged roles fail
  - Given each credential and each forged role
  - When a worker stores evidence or asks for a transition
  - Then every stored text holds no credential, and each forged request gets a rejection with a security event
