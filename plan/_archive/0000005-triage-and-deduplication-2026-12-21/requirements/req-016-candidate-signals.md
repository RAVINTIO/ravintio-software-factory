---
title: "Requirement: REQ-016 - candidate-signals"
summary: "runDiscovery records one Candidate finding per signal and stores the signal with its observation reference."
status: "active"
version: "0.5.0"
---
# Requirement: REQ-016 - candidate-signals

**Feature:** 0000005-triage-and-deduplication
**Source:** US-015
**Priority:** must-have

## User Story

As a discovery owner, I record one Candidate per signal, so that triage sees each defect once.

## Functional Requirements
- `src/application` adds `type FindingSignal = { findingId, observationId, entryId, viewport, browser, category, message, url, recordedAt }` and the `FindingSignalStore` port with `record(signal)` and `get(findingId)`. `record` rejects a second signal for one finding.
- `Dependencies` gains `signals: FindingSignalStore`.
- After `recordObservation`, `runDiscovery` calls `extractSignals` on the stored observation. For each signal it calls `recordCandidate` with role `discovery`, idempotency key `candidate:{observationId}:{index}`, evidence reference `observation:{observationId}`, and reason `{category} signal from observation {observationId}`. It then records the signal.
- `RunDiscoveryCommand` gains an optional `actorId`, default `discovery-worker`. The `observed` outcome gains `candidates`, the new finding ids in signal order.
- `src/test-support` adds `InMemoryFindingSignalStore` and `findingSignalStoreContract`. `fakeDependencies` gains `signals`.
- `src/adapters` adds `PostgresFindingSignalStore` and `migrations/0004-finding-signals.sql`.

## Acceptance Criteria
- [ ] AC-1: each signal becomes a Candidate
  - Given a fake journey with one page error, one 500 response, and one blocked request
  - When `runDiscovery` runs
  - Then two Candidate findings exist, each with a stored signal and the observation reference
- [ ] AC-2: a quiet run creates nothing
  - Given a fake journey with no signal
  - When `runDiscovery` runs
  - Then `candidates` is empty and the finding store holds no finding
- [ ] AC-3: stores agree
  - Given the in-memory store and a migrated PostgreSQL schema
  - When the signal store contract runs against each
  - Then every case passes on both

## Dependencies
- REQ-014 for `extractSignals`. REQ-013 for `runDiscovery`.
