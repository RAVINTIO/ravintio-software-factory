---
title: "Requirement: REQ-032 - security-event-store"
summary: "Security events land in PostgreSQL through a SecurityEventStore port, with URLs redacted, and recent reads them newest first."
status: "active"
version: "0.9.0"
---
# Requirement: REQ-032 - security-event-store

**Feature:** 0000009-hardening-and-runbooks
**Source:** US-032
**Priority:** must-have

## User Story

As a security reviewer, I read denied actions from PostgreSQL, so that the audit trail survives a restart.

## Functional Requirements

`src/application/src/ports.ts` adds:

```ts
export const SECURITY_EVENT_KINDS = [
  "denied-worker-control", "denied-transition", "blocked-request", "denied-model-call", "denied-checkpoint-prune",
] as const;
export type SecurityEventStore = SecurityEventSink & {
  // Newest first by insertion order, at most limit.
  recent(limit: number): Promise<readonly SecurityEvent[]>;
};
```

The application index exports both. A test checks that `SECURITY_EVENT_KINDS` lists each `SecurityEvent` kind.

`recordSecurityEvent` in `src/application/src/telemetry.ts` passes the `url` of a `blocked-request` event through `redactUrl` before the sink records it. Other kinds pass unchanged.

`RecordingSecuritySink` in test-support gains `recent(limit)` and implements `SecurityEventStore`. `securityEventStoreContract` in `contracts.ts` holds the shared cases.

`PostgresSecurityEventStore` in `src/adapters/src/postgres-security-event-store.ts` implements `SecurityEventStore` over a `pg` pool, and the adapters index exports it. `src/adapters/migrations/0008-security-events.sql` adds:

```sql
CREATE TABLE security_events (
  seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN (...the five kinds...)),
  occurred_at timestamptz NOT NULL,
  correlation_id text NOT NULL,
  event jsonb NOT NULL
);
CREATE INDEX security_events_occurred_at ON security_events (occurred_at);
```

`recent` returns the stored `event` objects, newest `seq` first. A limit below 1 returns an empty list.

## Acceptance Criteria

- [ ] AC-1: each kind round-trips
  - Given one event of each of the five kinds
  - When the store records them and `recent(10)` runs
  - Then it returns all five, newest first, equal to what it recorded
- [ ] AC-2: the limit and the order hold
  - Given three recorded events
  - When `recent(2)` and `recent(0)` run
  - Then the first returns the newest two and the second returns none
- [ ] AC-3: no credential lands
  - Given a `blocked-request` event whose URL holds `?token=x`
  - When `recordSecurityEvent` records it
  - Then the stored URL holds `[REDACTED]` in place of the token value
  - And migration 0008 refuses an unknown kind

## Non-Functional Requirements

| NFR | Target |
|-----|--------|
| NFR-044 | Application mutation score 80 or more |
| NFR-045 | The PostgreSQL store passes the same contract cases as the in-memory store |

## Out of Scope

- A change of `Dependencies.security`. It stays a `SecurityEventSink`, so callers need no change.
- Retention of security events.
