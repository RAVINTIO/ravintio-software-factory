---
title: "Requirement: REQ-041 - transient-model-failures"
summary: "A timeout, rate limit, provider error, or network error in fixFinding gives model-unavailable and keeps the finding InProgress."
status: "active"
version: "0.12.0"
---
# Requirement: REQ-041 - transient-model-failures

**Feature:** 0000016-lint-and-resilience-tests
**Source:** US-040
**Priority:** must-have

## User Story

As an operator, I rely on a fix that a transient model failure leaves in progress, so a later run can finish it.

## Functional Requirements

- `src/application/src/fix-finding.ts` exports `TRANSIENT_MODEL_FAILURES`, a frozen list of `timeout`, `rate-limited`, `provider-error`, and `network`.
- `FixFindingOutcome` gains `{ readonly kind: "model-unavailable"; readonly category: ModelFailureCategory }`.
- A `failed` model call with a category in the list returns `model-unavailable` with that category.
  - It writes no transition past InProgress, so the finding stays InProgress.
  - The lease goes free, as for `spend-limited`.
  - The `ModelCall` record keeps its `failed` outcome and category.
- A `failed` call in any other category still blocks with reason `model-failed`.
- The index exports `TRANSIENT_MODEL_FAILURES`.

## Acceptance Criteria

- [ ] AC-1: a transient failure keeps the fix in progress
  - Given an InProgress finding and a model provider that fails with `timeout`
  - When `fixFinding` runs
  - Then it returns `model-unavailable` with category `timeout`
  - And the finding stays InProgress with no event past the move to InProgress, the lease is free, and one `failed` `ModelCall` exists
- [ ] AC-2: each transient category behaves alike
  - Given a provider that fails with `rate-limited`, `provider-error`, or `network`
  - When `fixFinding` runs
  - Then each returns `model-unavailable` with its category, and a later run with an accepted output opens a pull request
- [ ] AC-3: other failures still block
  - Given a provider that fails with `auth`, `invalid-request`, `refusal`, or `truncated`
  - When `fixFinding` runs
  - Then each returns `blocked` with reason `model-failed`, and the finding moves to Blocked
