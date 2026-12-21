---
title: "Requirement: REQ-013 - browser-journey"
summary: "A Playwright runner for one entry in fresh Chromium behind the host check, and a discovery call that selects, runs, and records."
status: "active"
version: "0.4.0"
---
# Requirement: REQ-013 - browser-journey

**Feature:** 0000004-browser-evidence-capture
**Source:** US-012
**Priority:** must-have

## User Story

As a discovery owner, I run a selected entry in isolated Chromium, so that its errors and screenshot become evidence.

## Functional Requirements
- `src/application` adds the `JourneyRunner` port with `run(request)`. The request holds the entry, viewport, browser, start URL, and timeout. The result is a `RawJourney`.
- `src/browser` exports `PlaywrightJourneyRunner`. Each run launches Chromium, opens a fresh context at the viewport size, and closes both at the end.
- A context route aborts each request whose URL fails `isHostAllowed` and lists it under `blockedRequests`. Allowed requests continue, or go to an optional `fulfil` handler that tests use.
- The run captures console messages, page errors, failed requests with status 400 or more, and a full-page PNG screenshot.
- A run past its timeout ends with outcome `timeout`. A failed navigation ends with `navigation-failed`. A crash ends with `page-crashed`.
- `runDiscovery(deps, { catalogue, correlationId, timeoutMs })` selects with `selectNextCoverage`. It builds the start URL from the first allowed host and the start route, then runs the journey.
- `runDiscovery` records a `blocked-request` security event per blocked request, then calls `recordObservation`. A non-Chromium selection records outcome `unsupported-browser` with no run.
- CI installs Chromium with `playwright install --with-deps chromium` before `pnpm check`.

## Acceptance Criteria
- [ ] AC-1: a journey captures evidence
  - Given a fixture page with a console error, a failed image request, and a thrown error
  - When the runner loads it
  - Then the result holds each of the three and a PNG screenshot, with outcome `completed`
- [ ] AC-2: foreign hosts never load
  - Given a fixture page that requests a script from another host
  - When the runner loads it
  - Then the request appears under `blockedRequests` and the script never runs
- [ ] AC-3: discovery records each run
  - Given the example catalogue and the fake runner
  - When `runDiscovery` runs twice
  - Then the store holds two observations for two combinations, and each blocked request has a security event

## Dependencies
- REQ-012 for `recordObservation`.
