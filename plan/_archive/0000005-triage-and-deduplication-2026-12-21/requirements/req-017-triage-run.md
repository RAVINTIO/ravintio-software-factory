---
title: "Requirement: REQ-017 - triage-run"
summary: "triageFinding claims a Candidate, registers its key, merges repeats, promotes by policy, and records every decision."
status: "active"
version: "0.5.0"
---
# Requirement: REQ-017 - triage-run

**Feature:** 0000005-triage-and-deduplication
**Source:** US-016
**Priority:** must-have

## User Story

As a triage owner, I triage one Candidate at a time, so that repeats merge and passing findings reach Ready.

## Functional Requirements
- `src/application` adds the `TriageStore` port:
  - `register(dedupKey, findingId, observationId, at)` returns `{ primaryFindingId, sightings }`. The first call for a key sets the primary. `sightings` counts distinct observations under the key.
  - `record(decision)` appends a `TriageDecision`, and `decisions(findingId)` lists them in record order.
- `TriageDecision` holds `id`, `findingId`, `primaryFindingId`, `observationId`, `dedupKey`, `decision` (`promoted`, `deferred`, `merged`, or `rejected`), `reason`, `policyVersion`, the classification fields, `sightings`, `actorId`, `correlationId`, and `decidedAt`.
- `Dependencies` gains `triage: TriageStore`.
- `triageFinding(deps, { findingId, catalogue, actorId, correlationId })` follows the design triage flow with role `triage` fixed in code. The dedup key is the SHA-256 hex of `dedupBasis`.
- It returns `triaged` with the decision kind, the primary id, and the key, or `invalid-command`, `not-found`, `no-signal`, or `not-candidate`.
- `src/test-support` adds `InMemoryTriageStore` and `triageStoreContract`. `fakeDependencies` gains `triage`.
- `src/adapters` adds `PostgresTriageStore` and `migrations/0005-triage.sql`. `register` runs in one transaction.

## Acceptance Criteria
- [ ] AC-1: a repeat merges and promotes the primary
  - Given two observations of one page error on one entry, each with its Candidate
  - When `triageFinding` runs on both
  - Then the first stays Triaging with a `deferred` decision. The second becomes Duplicate, and the first reaches Ready with a `promoted` decision
- [ ] AC-2: rejection keeps its reason
  - Given a Candidate whose entry the catalogue no longer holds
  - When `triageFinding` runs
  - Then the finding moves to Rejected, and the decision reason reads `unknown-entry`
- [ ] AC-3: stores agree
  - Given the in-memory store and a migrated PostgreSQL schema
  - When the triage store contract runs against each, with 10 concurrent registers of one key
  - Then every case passes on both, and all 10 registers return one primary

## Dependencies
- REQ-015 for the policy. REQ-016 for the stored signal.
