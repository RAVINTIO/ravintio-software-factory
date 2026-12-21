---
title: "Requirement: REQ-012 - observation-record"
summary: "Bounded, redacted observations with content-hashed artefacts, stored in memory, on disk, and in PostgreSQL."
status: "active"
version: "0.4.0"
---
# Requirement: REQ-012 - observation-record

**Feature:** 0000004-browser-evidence-capture
**Source:** US-011
**Priority:** must-have

## User Story

As a triage owner, I read bounded observations with hashed artefacts, so that evidence stays small and verifiable.

## Functional Requirements
- `src/domain` exports `boundEvidence(raw, limits)` and `DEFAULT_EVIDENCE_LIMITS`. The bounds follow the design table, and the result lists what it dropped.
- `src/application` adds the `EvidenceStore` port with `put(bytes, mediaType)` and `get(sha256)`. `put` returns the SHA-256 hex digest and the byte count. A second `put` of the same bytes stores nothing new.
- `src/application` adds the `ObservationStore` port with `record(observation)`, `get(id)`, and `recent(limit)`.
- `recordObservation(deps, { selection, raw, correlationId })` redacts every text and URL, applies the bounds, stores the screenshot through `EvidenceStore`, and records the observation.
- `src/test-support` adds `InMemoryEvidenceStore`, `InMemoryObservationStore`, and a contract suite for each.
- `src/adapters` adds `FileEvidenceStore(rootDir)` and `PostgresObservationStore(pool)`, and migration `0003-observations.sql`. `FileEvidenceStore.get` refuses any digest that is not 64 lowercase hex characters.

## Acceptance Criteria
- [ ] AC-1: evidence stays inside its bounds
  - Given a raw journey with 60 console lines, a 3,000-character error, and a 2,500,000-byte screenshot
  - When `recordObservation` runs
  - Then the observation holds 50 lines, a cut error marked `truncated`, no screenshot, and the drop counts
- [ ] AC-2: the store keeps redacted, hashed evidence
  - Given a raw journey with a token in a request URL and a 10-byte screenshot
  - When `recordObservation` runs
  - Then the stored URL reads `[REDACTED]`, and the artefact holds the SHA-256 digest of those bytes
- [ ] AC-3: stores agree
  - Given the in-memory stores, a temp folder, and a migrated PostgreSQL schema
  - When the contract suites run against each
  - Then every case passes on both

## Dependencies
- REQ-011 for the redaction rules.
