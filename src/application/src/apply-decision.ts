import type { Decision, FindingState, ModelMetadata, Role } from "@ravintio/domain";
import type { Dependencies, FindingStore, Outcome } from "./ports.ts";
import { recordSecurityEvent, telemetryAttributes } from "./telemetry.ts";

export type DecisionContext = {
  readonly idempotencyKey: string;
  readonly expectedVersion: number;
  readonly actorId: string;
  readonly role: Role;
  readonly findingId: string;
  readonly requestedState: FindingState;
  readonly correlationId: string;
  readonly occurredAt: string;
};

export async function checkCommand(
  store: FindingStore,
  idempotencyKey: string,
): Promise<Outcome | undefined> {
  if (idempotencyKey.trim() === "") {
    return { kind: "invalid-command", detail: "idempotency key is required" };
  }
  return store.outcomeFor(idempotencyKey);
}

export async function applyDecision(
  deps: Dependencies,
  decision: Decision,
  context: DecisionContext,
): Promise<Outcome> {
  const attributes = {
    "finding.id": context.findingId,
    "finding.to": context.requestedState,
    "actor.role": context.role,
    "correlation.id": context.correlationId,
    // A rejected decision carries no event, so it has no known source state.
    ...(decision.kind === "rejected" ? {} : { "finding.from": decision.event.fromState }),
  };
  return deps.telemetry.span("finding.transition", telemetryAttributes(attributes), async (span) => {
    const outcome = await commitDecision(deps, decision, context);
    span.set(telemetryAttributes({ outcome: outcome.kind }));
    if (outcome.kind === "committed") {
      const counted = telemetryAttributes({ ...attributes, outcome: outcome.kind });
      deps.telemetry.count("ravintio.finding.transitions", 1, counted);
    }
    return outcome;
  });
}

async function commitDecision(
  deps: Dependencies,
  decision: Decision,
  context: DecisionContext,
): Promise<Outcome> {
  if (decision.kind === "rejected") {
    if (decision.reason === "role-not-authorised") {
      await recordSecurityEvent(deps, {
        kind: "denied-transition",
        occurredAt: context.occurredAt,
        actorId: context.actorId,
        role: context.role,
        findingId: context.findingId,
        requestedState: context.requestedState,
        correlationId: context.correlationId,
        reason: decision.reason,
      });
    }
    return { kind: "rejected", reason: decision.reason, detail: decision.detail };
  }

  const outcome: Outcome = { kind: "committed", finding: decision.finding, event: decision.event };
  const result = await deps.store.commit({
    finding: decision.finding,
    event: decision.event,
    expectedVersion: context.expectedVersion,
    idempotencyKey: context.idempotencyKey,
    outcome,
  });
  if (result.kind === "version-conflict") {
    return {
      kind: "version-conflict",
      expectedVersion: context.expectedVersion,
      actualVersion: result.actualVersion,
    };
  }
  return outcome;
}

export function withModel(model: ModelMetadata | undefined): { readonly model?: ModelMetadata } {
  return model === undefined ? {} : { model };
}
