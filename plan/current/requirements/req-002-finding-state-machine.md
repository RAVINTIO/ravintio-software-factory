---
title: "Requirement: REQ-002 - finding-state-machine"
summary: "A pure state machine that allows only listed transitions by one authorised role and builds immutable transition events."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-002 - finding-state-machine

**Feature:** 0000001-walking-skeleton
**Source:** US-002
**Priority:** must-have

## User Story

As a workflow owner, I rely on a pure state machine with one role per transition, so that no worker skips a stage.

## Functional Requirements
- `src/domain` exports the states Candidate, Triaging, Duplicate, Rejected, Ready, InProgress, PrOpen, HumanDecision, Resolved, and Blocked.
- `src/domain` exports the roles discovery, triage, fixer, and human.
- The transition table matches the table in `plan/current/design.md`, with one role per transition.
- `createCandidate` accepts a request from the discovery role only. It returns a finding at version 1 with its first event.
- `decideTransition` is a pure function. It takes a finding and a request and returns an accepted result or a rejection.
- An accepted result holds the next finding, with its version raised by 1, and a frozen transition event.
- A transition event holds finding id, actor id, role, time, and correlation id. It also holds both states, reason, policy decision, evidence, and optional model metadata.
- A rejection names one reason: `unknown-transition`, `role-not-authorised`, `missing-actor`, `missing-correlation`, `missing-reason`, or `missing-evidence`.
- Ready and PrOpen need at least one evidence reference. Other targets accept zero.
- The domain package imports nothing outside its own files.

## Acceptance Criteria
- [ ] AC-1: listed transitions pass for their role
  - Given a finding in each non-terminal state
  - When the authorised role requests each listed target with complete fields
  - Then the machine accepts the request, the version rises by 1, and the event names both states
- [ ] AC-2: every other request fails with a named reason
  - Given a finding in any state
  - When a request names an unlisted target, a wrong role, or an empty required field
  - Then the result is a rejection with the matching reason and the finding stays as it was
- [ ] AC-3: events are complete and frozen
  - Given an accepted transition
  - When code tries to change a field of its event or evidence list
  - Then the change throws in strict mode and the event still holds every required field

## Dependencies
- REQ-001 for the build and test tooling.
