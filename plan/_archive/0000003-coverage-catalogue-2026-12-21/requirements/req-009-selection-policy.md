---
title: "Requirement: REQ-009 - selection-policy"
summary: "A pure scoring rule that picks the next coverage combination and explains the choice."
status: "active"
version: "0.3.0"
---
# Requirement: REQ-009 - selection-policy

**Feature:** 0000003-coverage-catalogue
**Source:** US-008
**Priority:** must-have

## User Story

As a discovery owner, I rely on a pure scoring rule, so that urgent and stale entries run first with a rationale.

## Functional Requirements
- `src/domain` exports `selectCoverage(catalogue, latest, now)`. `latest` lists the newest past selection of each combination, with `entryId`, `viewport`, `browser`, and `selectedAt`.
- The rule follows the selection table in the design.
- A `selected` result holds `entryId`, `viewport`, `browser`, `catalogueVersion`, and a frozen `rationale`.
- The rationale holds `score`, `priorityPoints`, `stalenessHours`, `neverRun`, `combinations`, and `skippedForReview`, the ids of entries past their review date.
- With no live entry the result is `none` with reason `no-live-entries`.
- The rule never mutates its inputs.

## Acceptance Criteria
- [ ] AC-1: the highest score wins
  - Given two live entries with different priorities and no past selections
  - When `selectCoverage` runs
  - Then the higher priority entry wins with `neverRun` true and staleness 168
- [ ] AC-2: staleness rotates combinations
  - Given one entry with two viewports, one selected an hour ago
  - When `selectCoverage` runs
  - Then the other viewport wins, and ties break by entry id, viewport, then browser
- [ ] AC-3: stale reviews never run
  - Given an entry whose review date has passed
  - When `selectCoverage` runs
  - Then the rationale lists it under `skippedForReview`, and with no other entry the result is `none`

## Dependencies
- REQ-008 for the `Catalogue` type.
