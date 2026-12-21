---
title: "Data Contract: Application"
summary: "Defines the shape of the findings, events, idempotency records, leases, and coverage selections that application owns."
status: "active"
version: "0.3.0"
---
# Data Contract - Application

**Component:** application
**Feature:** 0000003-coverage-catalogue
**Owner:** application
**Schema Version:** 0.3.0

> `src/adapters/migrations/` holds the PostgreSQL schema. The in-memory stores in `@ravintio/test-support` keep the same shape.

## Tables

### findings

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| id | string | no | none | PK |
| state | FindingState | no | Candidate | one of the ten states |
| version | integer | no | 1 | at least 1, rises by 1 per event |
| createdAt | ISO-8601 string | no | none | none |

### transition_events

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| findingId | string | no | none | FK to findings.id |
| sequence | integer | no | none | equals the finding version it produced, unique per finding |
| actorId | string | no | none | not empty |
| role | Role | no | none | discovery, triage, fixer, or human |
| occurredAt | ISO-8601 string | no | none | none |
| correlationId | string | no | none | not empty |
| fromState | FindingState | yes | none | null only for the first event |
| toState | FindingState | no | none | none |
| reason | string | no | none | not empty |
| policyDecision | string | no | none | not empty |
| evidenceRefs | string array | no | empty | at least one for Ready and PrOpen |
| model | object | yes | none | model id and prompt version when a model took part |

### idempotency_records

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| key | string | no | none | PK |
| outcome | use case outcome | no | none | the first outcome for the key |
| recordedAt | ISO-8601 string | no | none | PostgreSQL only, set to `now()` on insert |

### work_leases

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| findingId | string | no | none | PK, a findings.id with no database FK |
| holder | string | no | none | not empty |
| token | string | no | none | not empty |
| acquiredAt | ISO-8601 string | no | none | none |
| expiresAt | ISO-8601 string | no | none | later than acquiredAt |

### coverage_selections

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| id | string | no | none | PK |
| entryId | string | no | none | a catalogue entry id |
| viewport | Viewport | no | none | `mobile`, `tablet`, or `desktop` |
| browser | Browser | no | none | `chromium`, `firefox`, or `webkit` |
| catalogueVersion | integer | no | none | at least 1 |
| rationale | SelectionRationale | no | none | holds the score and its parts. PostgreSQL also copies the score to a `score` column |
| correlationId | string | no | none | not empty |
| selectedAt | ISO-8601 string | no | none | none |

**Relationships:**
- one to many from findings to transition_events via findingId
- one to zero or one from findings to work_leases via findingId

## Invariants
- A commit writes the finding, its event, and its idempotency record together or not at all.
- A commit fails when the stored version differs from the expected version.
- Events are append-only and never change.
- Selections are append-only. `latest` returns the newest selection of each combination.
- A lease write succeeds only when the stored token equals the token the writer read, or no lease row exists.

## Migration History

| ID | Version | Description | Status | Destructive |
|----|---------|------------|--------|------------|
| M-001 | 0.1.0 | Initial in-memory shape | applied | no |
| M-002 | 0.2.0 | PostgreSQL schema and work leases (`src/adapters/migrations/0001-initial-schema.sql`) | applied | no |
| M-003 | 0.3.0 | Coverage selections (`src/adapters/migrations/0002-coverage-selections.sql`) | applied | no |
