---
title: "ADR 0032: Store at most 100 security events for each subject in 60 minutes"
summary: "recordSecurityEvent counts a subject's recent events. At the limit it stores nothing and counts the event as suppressed."
status: "proposed"
component: "application"
version: "0.11.0"
---
# ADR-0032 - Store at most 100 security events for each subject in 60 minutes

**Feature:** 0000015-denial-limits-and-ci-pins
**Component:** application
**Decided by:** agent
**Date:** 2026-12-25T12:25:06Z

## Context

ADR-0029 stores every security event in PostgreSQL. A hostile page can raise one `blocked-request` event for each request it makes, and a looping worker can raise one denial after another. Feature 9 security report S-005 left the growth of the table open. Brief section 13 asks for alerts on missing audit events, so a dropped event must still leave a trace.

## Decision

- The subject of an event is `entry:{entryId}` for a `blocked-request`, and `actor:{actorId}` for every other kind.
- `recordSecurityEvent` counts the subject's stored events in the last 60 minutes. At 100 or more it stores nothing and counts `ravintio.security.suppressed_events` with the event kind.
- The store takes the subject with each event, and migration 0010 adds a nullable `subject` column with an index on `(subject, occurred_at)`.
- The limit is a fixed constant, `SECURITY_EVENT_LIMIT`.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Lock out an actor after repeated denials | Slows an attacker | Stops a buggy worker for good, and a blocked request has no actor | The aim is bounded storage, not a new denial path |
| Store one summary event for each window | One row shows each flood | A new event kind and a write on the boundary | The counter shows the flood with no schema change |
| Limit by event kind as well as subject | Finer bounds | Five times the rows for one hostile subject | One limit for each subject bounds the table |
| Derive the subject in SQL from the jsonb | No new column | The rule lives in two languages | One TypeScript function names the subject |

## Consequences

**Positive:**
- One subject adds at most 100 rows an hour, so a flood grows the table by a fixed amount.

**Negative:**
- Events over the limit keep only a count, with no detail.
- Concurrent writes for one subject can each pass the count.
- Rows from before migration 0010 hold no subject and fall outside every count.
