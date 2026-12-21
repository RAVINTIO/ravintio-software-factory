---
title: "Feature Brief - browser-evidence-capture"
summary: "One catalogue journey runs in isolated Chromium, and redacted, bounded, hashed evidence lands as an observation."
status: "approved"
version: "0.4.0"
---
# Feature Brief - browser-evidence-capture

**Feature ID:** 0000004-browser-evidence-capture

## Business Goal

Triage needs evidence that a human can trust and reproduce. This row runs one selected journey in a fresh Chromium context on approved hosts only. It stores what the browser saw as a bounded, redacted observation with content-hashed artefacts.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Redaction rules | As a security owner, I rely on pure redaction rules, so that no token, cookie, or email reaches storage | must-have | 1 |
| Observation record | As a triage owner, I read bounded observations with hashed artefacts, so that evidence stays small and verifiable | must-have | 1 |
| Browser journey | As a discovery owner, I run a selected entry in isolated Chromium, so that console errors, failed requests, and a screenshot become evidence | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| domain | component-pack | existing | Adds redaction rules and evidence bounds |
| application | component-pack | existing | Adds the evidence and observation ports, `recordObservation`, and `runDiscovery` |
| browser | component-pack | new | Runs one journey in Playwright Chromium behind the host check |
| test-support | component-pack | existing | Adds fakes, contract suites, and a fixture site |
| adapters | component-pack | existing | Adds a file evidence store, a PostgreSQL observation store, and migration 0003 |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| observations, evidence files | application | adapters implements the ports |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Browser | Chromium through `playwright` 1.66.1 |
| Database | PostgreSQL 19 in CI, 16 or later supported |
| Artefact store | content-addressed files. S3 waits for row 8 |
| Testing | Vitest 5, StrykerJS 10 |
| Build target | local |

## Scope Boundaries

### In Scope
- Redaction of headers, URLs, and free text, with a count of redactions.
- Evidence bounds on lines, requests, text length, and screenshot size.
- A journey runner with a fresh context, a host guard, a timeout, and a screenshot.
- `recordObservation` and `runDiscovery`, the two ports, fakes, contract suites, and adapters.
- A Chromium install step in CI.

### Out of Scope
- Firefox and WebKit runs. Their selections record `unsupported-browser`.
- Video, traces, accessibility checks, and customer-like interaction beyond page load.

### Deferred
- S3-compatible artefact storage: row 8.
- Accessibility and layout checks: row 9.
- Scheduling of discovery runs: row 8.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Journey timeout | 30 seconds per run | Browser test with a page that never loads |
| Evidence bounds | 50 console lines, 50 requests, 2,048 characters per text, 2 MB per screenshot | Unit tests |
| Mutation score, domain | 90 or more | StrykerJS break threshold |

## Scenario Paths

**Happy path:**

> Discovery selects an entry and runs it in fresh Chromium. The store keeps a redacted observation with hashed artefacts.

**First-run path:**

> The evidence folder and the schema fill on the first run. Identical screenshot bytes store once.

**Error / sad path:**

> A blocked host, a timeout, or a crashed page still yields an observation with its outcome.

**Cross-session continuity:**

> Observations and artefacts outlive the worker, so triage in row 5 can read them.

## Acceptance Criteria

- [ ] Redaction removes bearer tokens, cookies, secret query values, JWTs, and emails, and counts each removal.
- [ ] Evidence bounds cut lists and texts at their limits and record what they dropped.
- [ ] The journey runner aborts requests to hosts outside the entry and records each as a blocked request.
- [ ] A journey captures console errors, failed requests, page errors, and a screenshot.
- [ ] `runDiscovery` stores one observation per run with artefact hashes, in memory and in PostgreSQL.
- [ ] CI installs Chromium and runs the browser tests.
