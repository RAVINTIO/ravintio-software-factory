---
title: "Requirement: REQ-004 - demo-walk"
summary: "A demo command that walks one finding from Candidate to PR open and prints its audit trail."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-004 - demo-walk

**Feature:** 0000001-walking-skeleton
**Source:** US-003
**Priority:** must-have

## User Story

As a reviewer, I run a demo that records each transition through fakes, so that I see who acted and why.

## Functional Requirements
- `pnpm demo` runs `src/application/src/demo.ts` on Node 26 with the `test-support` fakes.
- The demo records one candidate and applies Triaging, Ready, InProgress, and PrOpen, each by its authorised role.
- The demo prints one JSON line per event, in order, with every event field.
- The demo exits 0 when every step succeeds and 1 when any step fails.

## Acceptance Criteria
- [ ] AC-1: demo prints the full walk
  - Given an empty in-memory store
  - When the reviewer runs `pnpm demo`
  - Then the output holds five JSON lines from Candidate to PrOpen and the command exits 0
- [ ] AC-2: demo fails on a broken step
  - Given a demo walk with one step from the wrong role
  - When the walk runs
  - Then the walk reports the rejection reason and returns exit code 1

## Dependencies
- REQ-003 for the use cases.
