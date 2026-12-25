---
title: "Data Contract: Application"
summary: "Defines the shape of the findings, events, idempotency records, leases, coverage selections, worker records, and security events that application owns."
status: "active"
version: "0.8.0"
---
# Data Contract - Application

**Component:** application
**Feature:** 0000009-hardening-and-runbooks
**Owner:** application
**Schema Version:** 0.8.0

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

### observations

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| id | string | no | none | PK |
| selectionId | string | no | none | a coverage_selections.id |
| entryId, viewport, browser, catalogueVersion | as in coverage_selections | no | none | none |
| startUrl | string | no | none | redacted |
| outcome | Outcome | no | none | one of the five journey outcomes |
| startedAt, finishedAt | ISO-8601 string | no | none | finishedAt not before startedAt |
| environment | JSON | no | none | browser name, version, viewport size, and locale |
| evidence | JSON | no | none | redacted and bounded console, page error, failed, and blocked lists |
| artefacts | JSON | no | none | kind, SHA-256 digest, byte count, and media type of each artefact |
| redactions | integer | no | 0 | at least 0 |
| dropped | JSON | no | none | counts that the bounds dropped |
| correlationId | string | no | none | not empty |

### evidence files

Each artefact lives under its SHA-256 digest in the evidence store. The digest in `observations.artefacts` names it.

### finding_signals

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| findingId | string | no | none | PK, a findings id |
| observationId | string | no | none | an observations id |
| entryId, viewport, browser | as in observations | no | none | none |
| category | SignalCategory | no | none | one of the eight signal categories |
| message, url | string | no | none | redacted text from the observation |
| recordedAt | ISO-8601 string | no | none | none |

### dedup_keys and dedup_sightings

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| dedupKey | string | no | none | PK of dedup_keys, 64 hex characters |
| primaryFindingId | string | no | none | the first finding under the key |
| firstSeenAt | ISO-8601 string | no | none | none |
| observationId | string | no | none | PK with dedupKey in dedup_sightings |
| seenAt | ISO-8601 string | no | none | none |

### triage_decisions

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| seq | integer | no | next in sequence | PK, gives record order |
| id | string | no | none | unique |
| findingId, observationId, dedupKey | string | no | none | none |
| primaryFindingId | string | yes | null | null for a rejection |
| decision | string | no | none | promoted, deferred, merged, or rejected |
| reason, policyVersion | string | no | none | not empty |
| severity, confidence, reproducibility | string | no | none | policy values |
| customerImpact, owner | string | yes | null | null for an unknown entry |
| sightings | integer | no | none | at least 1 |
| actorId, correlationId | string | no | none | not empty |
| decidedAt | ISO-8601 string | no | none | none |

### model_calls

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| id | string | no | none | PK |
| promptId, promptVersion, provider, modelId | string | no | none | not empty |
| actorId, role, correlationId | string | no | none | not empty |
| startedAt | ISO-8601 string | no | none | indexed |
| latencyMs, redactions, inputTokens, outputTokens | integer | no | none | at least 0 |
| inputDigest | string | no | none | 64 hex characters, or empty for a call that never reached the provider |
| estimatedCostUsd | decimal | no | none | 6 decimal places |
| outcome | string | no | none | accepted, refused, rejected, failed, or denied |
| reason | string | yes | null | set for a rejection or a denial |
| failureCategory | string | yes | null | set only for a failed call |
| output | JSON | yes | null | set only for an accepted call |

### worker_controls

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| workerId | string | no | none | PK |
| state | WorkerState | no | none | running, paused, draining, or revoked |
| version | integer | no | none | rises by 1 per control |
| updatedAt | ISO-8601 string | no | none | none |

### worker_control_events

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| id | string | no | none | PK |
| workerId, actorId, role, reason, correlationId | string | no | none | none |
| command | WorkerCommand | no | none | pause, resume, drain, or revoke |
| from, to | WorkerState | no | none | one of the four worker states |
| occurredAt | ISO-8601 string | no | none | none |

### worker_checkpoints

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| id | string | no | none | PK |
| workerId, correlationId | string | no | none | none |
| step | JSON | no | none | the step command. PostgreSQL also copies its kind to `step_kind` |
| replayOf | string | yes | null | a worker_checkpoints id |
| startedAt | ISO-8601 string | no | none | none |
| finishedAt | ISO-8601 string | yes | null | set when the step ends |
| status | string | no | none | started, finished, or failed |
| outcomeKind, errorType | string | yes | null | the outcome kind, or the error class name |

### security_events

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| seq | integer | no | next in sequence | PK, gives record order. PostgreSQL only |
| kind | string | no | none | one of the six security event kinds, checked in PostgreSQL |
| occurredAt | ISO-8601 string | no | none | indexed |
| correlationId | string | no | none | none |
| subject | string | yes | null | `actor:{actorId}`, or `entry:{entryId}` for a `blocked-request`. Null only on rows from before M-011 |
| event | JSON | no | none | the whole event |

The index `security_events_subject_occurred_at` on `(subject, occurred_at)` serves the count of a subject's recent events.

**Retention:** nothing removes events on its own. `pruneSecurityEvents` removes events older than the age that a listed human operator gives, from 90 to 3650 days (ADR-0033).

**Relationships:**
- one to many from findings to transition_events via findingId
- one to zero or one from findings to work_leases via findingId

## Invariants
- A commit writes the finding, its event, and its idempotency record together or not at all.
- A commit fails when the stored version differs from the expected version.
- Events are append-only and never change.
- Selections are append-only. `latest` returns the newest selection of each combination.
- No store receives evidence before redaction and bounds.
- A dedup key has one primary finding, set by the first register.
- Only the discovery role creates a Candidate, and only the triage role decides it.
- An artefact digest equals the SHA-256 of its stored bytes.
- A model call record keeps a digest of the sent text, never the text.
- The spend in a window is the sum of `estimatedCostUsd` over calls that started in it.
- The operator directory file is not application data. A human owns it, and no component writes it.
- A control write succeeds only when the stored version equals the version the writer read. The state and its event commit together.
- Control events are append-only. A checkpoint changes once, when its step ends.
- The gate stores no checkpoint for a command in which it detects a credential.
- Pruning removes only `finished` and `failed` checkpoints that finished before the cutoff. It keeps each one that a kept checkpoint names in `replayOf`.
- A security event never changes. Only the security prune removes one. Application redacts a `blocked-request` URL before storage.
- Application stores no event for a subject that has 100 or more in the last 60 minutes (ADR-0032). Concurrent writes can each pass the count.
- A lease write succeeds only when the stored token equals the token the writer read, or no lease row exists.

## Migration History

| ID | Version | Description | Status | Destructive |
|----|---------|------------|--------|------------|
| M-001 | 0.1.0 | Initial in-memory shape | applied | no |
| M-002 | 0.2.0 | PostgreSQL schema and work leases (`src/adapters/migrations/0001-initial-schema.sql`) | applied | no |
| M-003 | 0.3.0 | Coverage selections (`src/adapters/migrations/0002-coverage-selections.sql`) | applied | no |
| M-004 | 0.4.0 | Observations (`src/adapters/migrations/0003-observations.sql`) | applied | no |
| M-005 | 0.5.0 | Finding signals (`src/adapters/migrations/0004-finding-signals.sql`) | applied | no |
| M-006 | 0.5.0 | Dedup keys, sightings, and triage decisions (`src/adapters/migrations/0005-triage.sql`) | applied | no |
| M-007 | 0.6.0 | Model calls (`src/adapters/migrations/0006-model-calls.sql`) | applied | no |
| M-008 | 0.8.0 | Worker controls, control events, and checkpoints (`src/adapters/migrations/0007-workers.sql`) | applied | no |
| M-009 | 0.9.0 | Security events (`src/adapters/migrations/0008-security-events.sql`) | applied | no |
| M-010 | 0.10.0 | Index on model call start times (`src/adapters/migrations/0009-model-calls-started-at.sql`) | applied | no |
| M-011 | 0.11.0 | Security event subject, its index, and a kind check that allows `denied-security-prune` (`src/adapters/migrations/0010-security-event-limits.sql`) | applied | no |
