import type { Role } from "@ravintio/domain";
import type { DenialReason, Dependencies } from "./ports.ts";
import { recordSecurityEvent, telemetryAttributes } from "./telemetry.ts";

// The floor keeps a quarter of events for an incident review.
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

const DAY_MS = 86_400_000;

async function deny(
  deps: Dependencies,
  { actorId, role, correlationId }: PruneSecurityEventsCommand,
  reason: DenialReason,
): Promise<PruneSecurityEventsOutcome> {
  await recordSecurityEvent(deps, {
    kind: "denied-security-prune",
    occurredAt: deps.clock.now(),
    actorId,
    role,
    reason,
    correlationId,
  });
  return { kind: "denied", reason };
}

async function checkAndPrune(deps: Dependencies, command: PruneSecurityEventsCommand): Promise<PruneSecurityEventsOutcome> {
  const { olderThanDays, actorId, role, correlationId } = command;
  for (const [field, value] of [["actorId", actorId], ["correlationId", correlationId]] as const) {
    if (value.trim() === "") return { kind: "invalid-command", detail: `${field} must not be blank` };
  }
  const { min, max } = SECURITY_EVENT_RETENTION_DAYS;
  if (!Number.isInteger(olderThanDays) || olderThanDays < min || olderThanDays > max) {
    return { kind: "invalid-command", detail: `olderThanDays must be a whole number from ${min} to ${max}` };
  }
  if (role !== "human") return deny(deps, command, "role");
  if (!(await deps.operators.isOperator(actorId))) return deny(deps, command, "unregistered-operator");

  const before = new Date(Date.parse(deps.clock.now()) - olderThanDays * DAY_MS).toISOString();
  const removed = await deps.security.pruneBefore(before);
  deps.telemetry.count("ravintio.security.events_pruned", removed, telemetryAttributes({ "correlation.id": correlationId }));
  return { kind: "pruned", removed, before };
}

// A human-only prune of security events older than the given age.
export async function pruneSecurityEvents(
  deps: Dependencies,
  command: PruneSecurityEventsCommand,
): Promise<PruneSecurityEventsOutcome> {
  const attributes = { "actor.role": command.role, "correlation.id": command.correlationId };
  return deps.telemetry.span("security.prune", telemetryAttributes(attributes), async (span) => {
    const result = await checkAndPrune(deps, command);
    span.set(telemetryAttributes({ outcome: result.kind }));
    return result;
  });
}
