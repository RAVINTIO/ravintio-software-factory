---
title: "Requirement: REQ-010 - selection-record"
summary: "A use case that selects and stores the next coverage combination, with in-memory and PostgreSQL stores."
status: "active"
version: "0.3.0"
---
# Requirement: REQ-010 - selection-record

**Feature:** 0000003-coverage-catalogue
**Source:** US-009
**Priority:** must-have

## User Story

As an operator, I see each selection with its catalogue version and rationale in PostgreSQL, so that rotation survives a restart.

## Functional Requirements
- `src/application` adds the `CoverageSelectionStore` port with `latest()` and `record(selection)`. `latest` returns the newest selection of each entry, viewport, and browser combination.
- `Dependencies` gains `coverage: CoverageSelectionStore`.
- `selectNextCoverage(deps, { catalogue, correlationId })` reads `latest`, calls `selectCoverage` with the clock time, and records the result with an id from `ids.next()`.
- It returns `selected` with the stored selection, `none` with the reason, or `invalid-command` for a blank correlation id.
- `src/test-support` adds `InMemoryCoverageSelectionStore` and `coverageSelectionStoreContract`. `fakeDependencies()` includes the store.
- `src/adapters` adds `PostgresCoverageSelectionStore` and `migrations/0002-coverage-selections.sql`.

## Acceptance Criteria
- [ ] AC-1: the store keeps the selection
  - Given the example catalogue and an empty store
  - When `selectNextCoverage` runs
  - Then the store holds one selection with the catalogue version, rationale, and correlation id
- [ ] AC-2: the next call rotates
  - Given one stored selection
  - When `selectNextCoverage` runs again an hour later
  - Then it picks another combination
- [ ] AC-3: stores agree
  - Given the in-memory store and a migrated PostgreSQL schema
  - When the contract suite runs against each
  - Then every case passes on both

## Dependencies
- REQ-009 for `selectCoverage`.
