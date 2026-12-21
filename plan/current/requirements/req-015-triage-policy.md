---
title: "Requirement: REQ-015 - triage-policy"
summary: "A pure, versioned policy that classifies a normalised signal and decides promote, defer, or reject with a reason."
status: "active"
version: "0.5.0"
---
# Requirement: REQ-015 - triage-policy

**Feature:** 0000005-triage-and-deduplication
**Source:** US-014
**Priority:** must-have

## User Story

As a triage owner, I rely on a versioned policy, so that each finding gets a classification and a decision with a reason.

## Functional Requirements
- `src/domain/src/triage-policy.ts` exports, through the domain index:
  - `TRIAGE_POLICY_VERSION` = `triage-policy/v1`, and `SEVERITIES` = `medium`, `high`, `critical`.
  - `classifySignal(normalised, entry, sightings)` returns frozen `{ severity, confidence, reproducibility, customerImpact, owner }`. `entry` may be `undefined`, which gives `customerImpact` and `owner` of `null`.
  - `decideTriage({ normalised, entry, sightings })` returns a frozen `{ decision, reason, policyVersion, classification }`. `decision` is `promote`, `defer`, or `reject`.
- The rules follow the design policy table and bullets. Reasons: `unknown-entry`, `empty-message`, `severity-threshold-met`, `repeat-threshold-met`, and `below-threshold`.
- `sightings` below 1 or not an integer counts as 1.

## Acceptance Criteria
- [ ] AC-1: a repeated high-severity signal promotes
  - Given a `page-error` on a known entry with 2 sightings
  - When `decideTriage` runs
  - Then the decision is `promote` with reason `severity-threshold-met`, confidence `medium`, and reproducibility `repeated`
- [ ] AC-2: a medium signal waits for three sightings and traffic
  - Given a `console-error` seen 3 times on a high-traffic entry, seen twice there, and seen 3 times on a low-traffic entry
  - When `decideTriage` runs on each
  - Then the first promotes with `repeat-threshold-met`, and the other two defer with `below-threshold`
- [ ] AC-3: missing information rejects
  - Given an unknown entry, and a `page-error` whose message normalised to empty
  - When `decideTriage` runs on each
  - Then each rejects with `unknown-entry` and `empty-message`, and the policy version reads `triage-policy/v1`

## Dependencies
- REQ-014 for the normalised signal.
