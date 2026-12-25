---
title: "ADR 0029: Store security events in an additive PostgreSQL table owned by application"
summary: "Migration 0008 adds security_events with the kind, the time, the correlation id, and the event as jsonb. recordSecurityEvent redacts a blocked request URL before any sink."
status: "proposed"
component: "application"
version: "0.9.0"
---
# ADR-0029 - Store security events in an additive PostgreSQL table owned by application

**Feature:** 0000009-hardening-and-runbooks
**Component:** application
**Decided by:** agent
**Date:** 2026-12-25T11:19:11Z

## Context

Brief 10 asks the system to log denied actions as security events. Today they reach only the in-memory `RecordingSecuritySink`, so a restart loses them. ADR-0004 gives application ownership of workflow data. CLAUDE.md lets the agent decide an additive change and record it in an ADR. The proposal is at `src/application/docs/migrations/proposed-security-events.md`.

## Decision

- Migration 0008 adds `security_events` with a `seq` identity, the kind under a check constraint, the time, the correlation id, and the whole event as `jsonb`.
- A `SecurityEventStore` port extends `SecurityEventSink` with `recent(limit)`. `Dependencies.security` keeps the sink type.
- `recordSecurityEvent` passes a blocked request URL through `redactUrl` before any sink, as well as at the source.
- The migration adds and changes nothing else, so the agent decides it here.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| One column for each field | Typed columns | Each new kind needs a migration | The kinds differ in shape |
| Emit security events only as telemetry | No table | The platform may sample or drop them | An audit trail must not depend on sampling |
| Change `Dependencies.security` to the store type | One port | Every caller and fake changes | Writers need only `record` |

## Consequences

**Positive:**
- Denied actions survive a restart. The kind, the time, and the correlation id have their own columns for a reviewer's query.

**Negative:**
- The table grows with each event. No retention rule exists yet.
