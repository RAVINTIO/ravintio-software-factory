---
title: "Requirement: REQ-037 - security-event-limit"
summary: "recordSecurityEvent stores at most 100 events for each subject in 60 minutes, and counts each event over the limit."
status: "active"
version: "0.11.0"
---
# Requirement: REQ-037 - security-event-limit

**Feature:** 0000015-denial-limits-and-ci-pins
**Source:** US-036
**Priority:** must-have

## User Story

As a security reviewer, I rely on a limit of stored events for each subject, so a flood cannot fill the store.

## Functional Requirements

`src/application/src/security-events.ts` exports, through the application index:

```ts
export const SECURITY_EVENT_LIMIT = Object.freeze({ maxPerSubject: 100, windowMinutes: 60 });
// "entry:{entryId}" for a blocked-request event, "actor:{actorId}" for every other kind.
export function securityEventSubject(event: SecurityEvent): string;
```

`SecurityEventSink` in `src/application/src/ports.ts` changes:

```ts
export type SecurityEventSink = {
  record(event: SecurityEvent, subject: string): Promise<void>;
  // Events with this subject whose occurredAt is at or after `since`.
  countSince(subject: string, since: string): Promise<number>;
};
```

`recordSecurityEvent` changes:

- It redacts the event as before, then reads `countSince(subject, clock now minus 60 minutes)`.
- At 100 or more, it stores nothing. It counts `ravintio.security.suppressed_events` by 1 with the `security.kind` attribute.
- Below 100, it stores the event with its subject and counts `ravintio.security.events` as before.
- `COUNTER_NAMES` gains `ravintio.security.suppressed_events`.

`RecordingSecuritySink` and `PostgresSecurityEventStore` implement both methods. `securityEventStoreContract` covers them. Migration `0010-security-event-limits.sql` adds the nullable column `subject text` and `CREATE INDEX security_events_subject_occurred_at ON security_events (subject, occurred_at)`.

## Acceptance Criteria

- [ ] AC-1: events below the limit land
  - Given a subject with 99 stored events in the last 60 minutes, and 500 older events
  - When `recordSecurityEvent` runs for that subject
  - Then the store holds the new event, and `countSince` gives 100
- [ ] AC-2: events at the limit get suppressed and counted
  - Given a subject with 100 stored events in the window
  - When `recordSecurityEvent` runs for that subject, and once for another subject
  - Then the first event lands nowhere, `ravintio.security.suppressed_events` counts 1 with its kind, and the other subject's event lands
- [ ] AC-3: the subject names the actor or the entry
  - Given one event of each kind
  - When `securityEventSubject` runs on each
  - Then a `blocked-request` gives `entry:{entryId}`, and every other kind gives `actor:{actorId}`
