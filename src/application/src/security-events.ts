import type { SecurityEvent } from "./ports.ts";

// At most maxPerSubject stored events for one subject in the last windowMinutes.
export const SECURITY_EVENT_LIMIT = Object.freeze({ maxPerSubject: 100, windowMinutes: 60 });

// A hostile page raises blocked requests under its journey entry, so the entry is their subject.
export function securityEventSubject(event: SecurityEvent): string {
  return event.kind === "blocked-request" ? `entry:${event.entryId}` : `actor:${event.actorId}`;
}
