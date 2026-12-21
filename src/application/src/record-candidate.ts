import { createCandidate } from "@ravintio/domain";
import type { Dependencies, Outcome, RecordCandidateCommand } from "./ports.ts";

export async function recordCandidate(
  deps: Dependencies,
  command: RecordCandidateCommand,
): Promise<Outcome> {
  if (command.idempotencyKey.trim() === "") {
    return { kind: "invalid-command", detail: "idempotency key is required" };
  }

  const stored = await deps.store.outcomeFor(command.idempotencyKey);
  if (stored !== undefined) return stored;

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
    ...(command.model === undefined ? {} : { model: command.model }),
  });

  if (decision.kind === "rejected") {
    if (decision.reason === "role-not-authorised") {
      await deps.security.record({
        kind: "denied-transition",
        occurredAt,
        actorId: command.actorId,
        role: command.role,
        findingId,
        requestedState: "Candidate",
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
    expectedVersion: 0,
    idempotencyKey: command.idempotencyKey,
    outcome,
  });
  if (result.kind === "version-conflict") {
    return { kind: "version-conflict", expectedVersion: 0, actualVersion: result.actualVersion };
  }
  return outcome;
}
