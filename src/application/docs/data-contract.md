---
title: "Data Contract: Application"
summary: "Defines the shape of finding state, transition events, and idempotency records owned by the application component."
status: "active"
version: "0.1.0"
---
# Data Contract - Application

**Component:** application
**Feature:** 0000001-walking-skeleton
**Owner:** application
**Schema Version:** 0.1.0

> In roadmap row 1 the data lives in memory behind the `FindingStore` port. Row 2 maps it to PostgreSQL tables.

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

**Relationships:**
- one to many from findings to transition_events via findingId

## Invariants
- A commit writes the finding, its event, and its idempotency record together or not at all.
- A commit fails when the stored version differs from the expected version.
- Events are append-only and never change.

## Migration History

| ID | Version | Description | Status | Destructive |
|----|---------|------------|--------|------------|
| M-001 | 0.1.0 | Initial in-memory shape | applied | no |
