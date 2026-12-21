---
title: "Requirement: REQ-014 - signals-and-keys"
summary: "Pure extraction of defect signals from an observation, normalisation of route and message, and a versioned key basis."
status: "active"
version: "0.5.0"
---
# Requirement: REQ-014 - signals-and-keys

**Feature:** 0000005-triage-and-deduplication
**Source:** US-013
**Priority:** must-have

## User Story

As a triage owner, I rely on pure signal extraction and normalisation, so that the same defect always gets the same key.

## Functional Requirements
- `src/domain/src/signals.ts` exports, through the domain index:
  - `SIGNAL_CATEGORIES`, frozen: `page-crash`, `navigation-failure`, `timeout`, `page-error`, `server-error`, `client-error`, `request-failure`, `console-error`.
  - `MAX_SIGNALS_PER_OBSERVATION` = 20 and `DEDUP_KEY_VERSION` = `dedup/v1`.
  - `type Signal = { category: SignalCategory; message: string; url: string }`.
  - `extractSignals({ outcome, evidence, startUrl }, limit?)` returns frozen `{ signals, dropped }`. It follows the design extraction table and order.
  - `normaliseRoute(url)`, `normaliseMessage(text)`, and `normaliseSignal(signal)`, which returns `{ category, route, message }`. Only `page-error` and `console-error` messages pass through `normaliseMessage`.
  - `dedupBasis(entryId, normalised)` returns `dedup/v1|{entryId}|{category}|{route}|{message}`.
- Every function is pure and never mutates its input.

## Acceptance Criteria
- [ ] AC-1: evidence becomes signals
  - Given outcome `page-crashed`, a page error, a 503, a 404, a status 0 request, a console error, a resource-load echo, and a warning
  - When `extractSignals` runs
  - Then it returns six signals in the design order, and the echo and the warning are absent
- [ ] AC-2: the cap holds
  - Given 30 page errors
  - When `extractSignals` runs
  - Then it returns 20 signals and `dropped` is 10
- [ ] AC-3: two runs of one defect share a key basis
  - Given page errors `Cannot read 'total' of order 8812 at https://shop/a?x=1` and `Cannot read 'items' of order 9917 at https://shop/b`, on routes `/orders/8812/` and `/orders/9917?tab=2`
  - When both normalise
  - Then both give route `/orders/:n` and one key basis

## Dependencies
- REQ-012 for the `Evidence` and `JourneyOutcome` types.
