---
title: "Feature Brief - triage-and-deduplication"
summary: "Discovery records one Candidate per signal. Triage normalises it, merges repeats by a deterministic key, and promotes or rejects with a reason."
status: "approved"
version: "0.5.0"
---
# Feature Brief - triage-and-deduplication

**Feature ID:** 0000005-triage-and-deduplication

## Business Goal

A fixer must work only on real, repeated defects. This row turns each defect signal in an observation into a Candidate finding. A separate triage role merges repeats under one deterministic key and promotes findings that pass an explicit, versioned policy. Every decision keeps its reason.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Signals and keys | As a triage owner, I rely on pure signal extraction and normalisation, so that the same defect always gets the same key | must-have | 1 |
| Triage policy | As a triage owner, I rely on a versioned policy, so that each finding gets a severity, a confidence, and a decision with a reason | must-have | 1 |
| Candidate signals | As a discovery owner, I record one Candidate per signal, so that triage sees each defect once | must-have | 1 |
| Triage run | As a triage owner, I triage one Candidate at a time, so that repeats merge and passing findings reach Ready | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| domain | component-pack | existing | Adds signal extraction, normalisation, the key basis, and the triage policy |
| application | component-pack | existing | Adds the signal and triage ports, candidate recording in `runDiscovery`, and `triageFinding` |
| test-support | component-pack | existing | Adds in-memory signal and triage stores and their contract suites |
| adapters | component-pack | existing | Adds PostgreSQL signal and triage stores and migration 0004 |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| finding signals, dedup keys, triage decisions | application | adapters implements the ports |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Database | PostgreSQL 19 in CI, 16 or later supported |
| Testing | Vitest 5, StrykerJS 10 |
| Build target | local |

## Scope Boundaries

### In Scope
- Signal extraction from observation outcomes, page errors, failed requests, and console errors.
- Route and message normalisation and a versioned key basis.
- Severity, confidence, customer impact, reproducibility, and owner classification.
- A versioned triage policy with promote, defer, merge, and reject decisions.
- Candidate creation in `runDiscovery`, `triageFinding`, both ports, fakes, contract suites, and adapters.

### Out of Scope
- Model-assisted triage. Row 6 adds the model gateway.
- A human-facing queue screen. Row 8 adds operations views.

### Deferred
- A scheduled triage worker loop: row 8.
- Re-triage when the policy version changes: row 9.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Signals per observation | 20 at most | Unit test |
| Mutation score, domain | 90 or more | StrykerJS break threshold |
| Mutation score, application | 80 or more | StrykerJS break threshold |
| Triage call | under 50 ms with fakes | Unit test timing |

## Scenario Paths

**Happy path:**

> A page error appears in two runs of one journey. The second Candidate merges as a Duplicate, and its sighting promotes the first finding to Ready.

**First-run path:**

> The key registry starts empty. The first signal registers its key and stays in Triaging with a deferral reason.

**Error / sad path:**

> A signal with no message, or from an entry that the catalogue no longer holds, becomes Rejected with a named reason.

**Cross-session continuity:**

> Keys, sightings, and decisions live in PostgreSQL, so a later worker merges into older findings.

## Acceptance Criteria

- [ ] Signal extraction turns outcomes, page errors, failed requests, and console errors into at most 20 signals, and skips Chromium resource-load echoes.
- [ ] Normalisation maps the same defect from different runs to one key basis, with ids, numbers, and query strings removed.
- [ ] The policy classifies each finding and returns promote, defer, or reject with a reason and the policy version.
- [ ] `runDiscovery` records one Candidate per signal with its observation reference.
- [ ] `triageFinding` merges a repeat as Duplicate, promotes a primary that passes the policy to Ready, and records every decision.
- [ ] The signal and triage stores pass shared contracts in memory and in PostgreSQL.
