---
title: "Requirement: REQ-038 - security-event-retention"
summary: "pruneSecurityEvents removes events older than the given age for a listed operator, and refuses an age under 90 days."
status: "active"
version: "0.11.0"
---
# Requirement: REQ-038 - security-event-retention

**Feature:** 0000015-denial-limits-and-ci-pins
**Source:** US-037
**Priority:** must-have

## User Story

As an operator, I prune security events older than a set age, so that the store stops growing.

## Functional Requirements

`src/application/src/security-retention.ts` exports, through the application index:

```ts
export const SECURITY_EVENT_RETENTION_DAYS = Object.freeze({ min: 90, max: 3650 });
export type PruneSecurityEventsCommand = {
  readonly olderThanDays: number;
  readonly actorId: string;
  readonly role: Role;
  readonly reason: string;
  readonly correlationId: string;
};
export type PruneSecurityEventsOutcome =
  | { readonly kind: "pruned"; readonly removed: number; readonly before: string }
  | { readonly kind: "denied"; readonly reason: DenialReason }
  | { readonly kind: "invalid-command"; readonly detail: string };
export function pruneSecurityEvents(deps: Dependencies, command: PruneSecurityEventsCommand): Promise<PruneSecurityEventsOutcome>;
```

- A blank `actorId` or `correlationId` gives `invalid-command` with `{field} must not be blank`.
- An age that is not a whole number from 90 to 3650 gives `invalid-command` with `olderThanDays must be a whole number from 90 to 3650`.
- A role other than `human` gives `denied` with reason `role`. A `human` id that the directory does not list gives `denied` with reason `unregistered-operator`.
- Each denial stores a `denied-security-prune` event through `recordSecurityEvent`, with `occurredAt`, `actorId`, `role`, `reason`, and `correlationId`. `SECURITY_EVENT_KINDS` gains the kind at the end.
- Success calls `pruneBefore(before)` with clock now minus the age in days. It returns the count removed, and counts `ravintio.security.events_pruned` by that count.
- The use case runs in a span `security.prune` with the outcome attribute. `SPAN_NAMES` and `COUNTER_NAMES` gain the names.

`SecurityEventSink` gains:

```ts
// Removes events whose occurredAt is before `before`. Returns the count removed.
pruneBefore(before: string): Promise<number>;
```

Migration `0010-security-event-limits.sql` replaces `security_events_kind_check` with a check that also allows `denied-security-prune`.

## Acceptance Criteria

- [ ] AC-1: a listed operator prunes old events
  - Given events 100 days old and 10 days old, and the listed operator `operator-1`
  - When `pruneSecurityEvents` runs with 90 days
  - Then it gives `pruned` with `removed: 1`, the 10-day event stays, and `ravintio.security.events_pruned` counts 1
- [ ] AC-2: an age under the floor gets refused
  - Given ages 89, 0, 3651, and 90.5
  - When `pruneSecurityEvents` runs with each
  - Then each gives `invalid-command`, and no event leaves the store
- [ ] AC-3: an unlisted or non-human actor gets denied
  - Given `operator-2` with the human role, and `operator-1` with the triage role
  - When `pruneSecurityEvents` runs for each
  - Then each gives `denied`, no event leaves the store, and a `denied-security-prune` event names the reason
