---
title: "Feature Brief - denial limits and CI pins"
summary: "Security events stop at a limit for each subject, old events age out by a human prune, CI pins gitleaks by checksum, and mutation runs weekly."
status: "approved"
version: "0.11.0"
---
# Feature Brief - denial limits and CI pins

**Feature ID:** 0000015-denial-limits-and-ci-pins

## Business Goal

The north star asks for an audit trail that a hostile input cannot flood. Today a hostile page can raise one stored security event for each request it makes, and nothing removes old events. CI installs gitleaks with whatever Go version the runner image holds. The brief also asks for a complete mutation campaign at least weekly. This release bounds and ages out security events, pins the gitleaks binary, and schedules the campaign.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Denial record limit | As a security reviewer, I rely on a limit of stored events for each subject, so that a flood of denials cannot fill the store | must-have | 1 |
| Event retention | As an operator, I prune security events older than a set age, so that the store stops growing | must-have | 1 |
| CI pins and campaign | As a maintainer, I rely on CI to check the gitleaks archive and run mutation weekly, so that the gates stay trustworthy | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| application | component-pack | existing | Adds the event limit in `recordSecurityEvent`, `pruneSecurityEvents`, and the port methods |
| test-support | component-pack | existing | Adds `countSince` and `pruneBefore` to the in-memory store, and contract cases |
| adapters | component-pack | existing | Adds `countSince` and `pruneBefore` to `PostgresSecurityEventStore`, and migration 0010 |
| quality-gates | component-pack | existing | Tests the pinned gitleaks download and the weekly workflow |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| security events | application | adapters stores, counts, and prunes them through the port |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Database | PostgreSQL through `pg`, with an additive column, an index, and a wider kind check |
| CI | GitHub Actions, with every action pinned by commit SHA |
| Testing | Vitest 5, StrykerJS 10 |
| Build target | local |

## Scope Boundaries

### In Scope
- A limit of 100 stored security events for each subject in 60 minutes. A subject is the actor id, or the journey entry for a blocked request.
- A counter `ravintio.security.suppressed_events` for each event over the limit.
- `pruneSecurityEvents`, a human-only prune of events older than 90 to 3650 days.
- A gitleaks archive download in CI, checked against its SHA-256.
- A weekly workflow that runs `pnpm mutate` on `main`, and runs on demand.

### Out of Scope
- A lockout of an actor after repeated denials. A buggy worker would lose all work.
- Automatic retention. A human runs the prune.

### Deferred
- ESLint and resilience tests: row 12.
- The runbook for the prune and the alert on suppressed events: row 15.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Stored events for each subject | exactly 100 in any 60-minute window, apart from concurrent writes | Contract tests in memory and on PostgreSQL |
| Retention floor | no prune of events younger than 90 days | Use case tests |
| Mutation score, application | 80 or more | StrykerJS break threshold |
| CI pins | 0 floating toolchains, and every action pinned by SHA | quality-gates tests on the workflow files |

## Scenario Paths

**Happy path:**

> An actor's first denial lands in `security_events`. A listed operator prunes events older than 90 days and gets the count removed.

**First-run path:**

> An empty table counts 0 for every subject, so the first event lands.

**Error / sad path:**

> The 101st event for one subject in 60 minutes lands nowhere and counts on `ravintio.security.suppressed_events`. A prune under 90 days gets `invalid-command`. An unlisted actor gets `denied` and a `denied-security-prune` event.

**Cross-session continuity:**

> The count reads stored events, so a restart keeps the window.

## Acceptance Criteria

- [ ] `recordSecurityEvent` stores at most 100 events for each subject in 60 minutes, and counts each event over the limit.
- [ ] `pruneSecurityEvents` removes events older than the given age for a listed operator, and refuses an age under 90 days.
- [ ] CI installs gitleaks from an archive that it checks against a pinned SHA-256, and a weekly workflow runs `pnpm mutate`.
