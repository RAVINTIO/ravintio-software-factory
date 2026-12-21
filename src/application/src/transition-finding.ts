import { decideTransition } from "@ravintio/domain";
import type { Dependencies, Outcome, TransitionFindingCommand } from "./ports.ts";

export async function transitionFinding(
  deps: Dependencies,
  command: TransitionFindingCommand,
): Promise<Outcome> {
  if (command.idempotencyKey.trim() === "") {
    return { kind: "invalid-command", detail: "idempotency key is required" };
  }

  const stored = await deps.store.outcomeFor(command.idempotencyKey);
  if (stored !== undefined) return stored;

  const current = await deps.store.get(command.findingId);
  if (current === undefined) {
    return { kind: "not-found", findingId: command.findingId };
  }
  if (current.version !== command.expectedVersion) {
    return {
      kind: "version-conflict",
      expectedVersion: command.expectedVersion,
      actualVersion: current.version,
    };
  }

  const occurredAt = deps.clock.now();
  const decision = decideTransition(current, {
    actorId: command.actorId,
    role: command.role,
    to: command.to,
    occurredAt,
    correlationId: command.correlationId,
    reason: command.reason,
    evidenceRefs: command.evidenceRefs,
    ...(command.model === undefined ? {} : { model: command.model }),
  });

  if (decision.kind === "rejected") {
    if (decision.reason === "role-not-authorised") {
      await deps.security.record({
        kind: "denied-transition",
        occurredAt,
        actorId: command.actorId,
        role: command.role,
        findingId: command.findingId,
        requestedState: command.to,
        correlationId: command.correlationId,
        reason: decision.reason,
      });
    }
    return { kind: "rejected", reason: decision.reason, detail: decision.detail };
  }

  const outcome: Outcome = { kind: "committed", finding: decision.finding, event: decision.event };
  const result = await deps.store.commit({
    finding: decision.finding,
    event: decision.event,
    expectedVersion: command.expectedVersion,
    idempotencyKey: command.idempotencyKey,
    outcome,
  });
  if (result.kind === "version-conflict") {
    return {
      kind: "version-conflict",
      expectedVersion: command.expectedVersion,
      actualVersion: result.actualVersion,
    };
  }
  return outcome;
}
