import { createCandidate } from "@ravintio/domain";
import type { Dependencies, Outcome, RecordCandidateCommand } from "./ports.ts";
import { applyDecision, checkCommand, withModel } from "./apply-decision.ts";

export async function recordCandidate(
  deps: Dependencies,
  command: RecordCandidateCommand,
): Promise<Outcome> {
  const early = await checkCommand(deps.store, command.idempotencyKey);
  if (early !== undefined) return early;

  const occurredAt = deps.clock.now();
  const findingId = deps.ids.next();
  const decision = createCandidate({
    findingId,
    actorId: command.actorId,
    role: command.role,
    occurredAt,
    correlationId: command.correlationId,
    reason: command.reason,
    evidenceRefs: command.evidenceRefs,
    ...withModel(command.model),
  });

  return applyDecision(deps, decision, {
    idempotencyKey: command.idempotencyKey,
    expectedVersion: 0,
    actorId: command.actorId,
    role: command.role,
    findingId,
    requestedState: "Candidate",
    correlationId: command.correlationId,
    occurredAt,
  });
}
