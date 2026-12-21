import { decideTransition } from "@ravintio/domain";
import type { Dependencies, Outcome, TransitionFindingCommand } from "./ports.ts";
import { applyDecision, checkCommand, withModel } from "./apply-decision.ts";

export async function transitionFinding(
  deps: Dependencies,
  command: TransitionFindingCommand,
): Promise<Outcome> {
  const early = await checkCommand(deps.store, command.idempotencyKey);
  if (early !== undefined) return early;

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
    ...withModel(command.model),
  });

  return applyDecision(deps, decision, {
    idempotencyKey: command.idempotencyKey,
    expectedVersion: command.expectedVersion,
    actorId: command.actorId,
    role: command.role,
    findingId: command.findingId,
    requestedState: command.to,
    correlationId: command.correlationId,
    occurredAt,
  });
}
