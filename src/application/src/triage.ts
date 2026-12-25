import { createHash } from "node:crypto";
import { TRIAGE_POLICY_VERSION, dedupBasis, decideTriage, normaliseSignal } from "@ravintio/domain";
import type { Catalogue, FindingState } from "@ravintio/domain";
import type { Dependencies, FindingSignal, TriageDecisionRecordKind } from "./ports.ts";
import { transitionFinding } from "./transition-finding.ts";

const TRIAGE_ROLE = "triage";

export type TriageFindingCommand = {
  readonly findingId: string;
  readonly catalogue: Catalogue;
  readonly actorId: string;
  readonly correlationId: string;
};

export type TriageFindingOutcome =
  | {
      readonly kind: "triaged";
      readonly decision: TriageDecisionRecordKind;
      readonly primaryFindingId: string | null;
      readonly dedupKey: string;
    }
  | { readonly kind: "invalid-command"; readonly detail: string }
  | { readonly kind: "not-found"; readonly findingId: string }
  | { readonly kind: "no-signal"; readonly findingId: string }
  | { readonly kind: "not-candidate"; readonly findingId: string; readonly state: FindingState };

const blank = (value: string): boolean => value.trim() === "";
const entryOf = (catalogue: Catalogue, entryId: string) => catalogue.entries.find((e) => e.id === entryId);
const sha256Hex = (text: string): string => createHash("sha256").update(text).digest("hex");

export async function triageFinding(deps: Dependencies, command: TriageFindingCommand): Promise<TriageFindingOutcome> {
  if (blank(command.findingId) || blank(command.actorId) || blank(command.correlationId)) {
    return { kind: "invalid-command", detail: "findingId, actorId and correlationId must be non-empty" };
  }
  const { findingId } = command;
  const finding = await deps.store.get(findingId);
  if (finding === undefined) return { kind: "not-found", findingId };
  const signal = await deps.signals.get(findingId);
  if (signal === undefined) return { kind: "no-signal", findingId };
  // Every triage path records a decision. Its own claim with no decision means a crash after the claim.
  const interrupted =
    finding.state === "Triaging" &&
    (await deps.store.outcomeFor(`triage:claim:${findingId}`)) !== undefined &&
    (await deps.triage.decisions(findingId)).length === 0;
  if (finding.state !== "Candidate" && !interrupted) return { kind: "not-candidate", findingId, state: finding.state };

  const normalised = normaliseSignal(signal);
  const entry = entryOf(command.catalogue, signal.entryId);
  const dedupKey = sha256Hex(dedupBasis(signal.entryId, normalised));

  await move(deps, command, findingId, "Triaging", `triage:claim:${findingId}`, "triage claim", []);

  const pre = decideTriage({ normalised, entry, sightings: 1 });
  if (pre.decision === "reject") {
    await move(deps, command, findingId, "Rejected", `triage:reject:${findingId}`, pre.reason, []);
    await recordDecision(deps, command, signal, dedupKey, "rejected", pre, null, 1);
    return { kind: "triaged", decision: "rejected", primaryFindingId: null, dedupKey };
  }

  const { primaryFindingId, sightings } = await deps.triage.register(
    dedupKey,
    findingId,
    signal.observationId,
    deps.clock.now(),
  );

  if (primaryFindingId !== findingId) {
    const reason = `duplicate-of:${primaryFindingId}`;
    await move(deps, command, findingId, "Duplicate", `triage:duplicate:${findingId}`, reason, []);
    const verdict = decideTriage({ normalised, entry, sightings });
    await recordDecision(deps, command, signal, dedupKey, "merged", verdict, primaryFindingId, sightings, reason);
    await decidePrimary(deps, command, primaryFindingId, dedupKey, sightings);
    return { kind: "triaged", decision: "merged", primaryFindingId, dedupKey };
  }

  const decision = await decide(deps, command, findingId, signal, dedupKey, sightings);
  return { kind: "triaged", decision, primaryFindingId: findingId, dedupKey };
}

async function decidePrimary(
  deps: Dependencies,
  command: TriageFindingCommand,
  primaryId: string,
  dedupKey: string,
  sightings: number,
): Promise<void> {
  const primary = await deps.store.get(primaryId);
  const signal = await deps.signals.get(primaryId);
  if (primary === undefined || signal === undefined || primary.state !== "Triaging") return;
  await decide(deps, command, primaryId, signal, dedupKey, sightings);
}

async function decide(
  deps: Dependencies,
  command: TriageFindingCommand,
  findingId: string,
  signal: FindingSignal,
  dedupKey: string,
  sightings: number,
): Promise<"promoted" | "deferred"> {
  const entry = entryOf(command.catalogue, signal.entryId);
  const verdict = decideTriage({ normalised: normaliseSignal(signal), entry, sightings });
  if (verdict.decision === "promote") {
    await move(deps, command, findingId, "Ready", `triage:ready:${findingId}:${sightings}`, verdict.reason, [
      `observation:${signal.observationId}`,
    ]);
    await recordDecision(deps, command, signal, dedupKey, "promoted", verdict, findingId, sightings);
    return "promoted";
  }
  await recordDecision(deps, command, signal, dedupKey, "deferred", verdict, findingId, sightings);
  return "deferred";
}

async function move(
  deps: Dependencies,
  command: TriageFindingCommand,
  findingId: string,
  to: FindingState,
  idempotencyKey: string,
  reason: string,
  evidenceRefs: readonly string[],
): Promise<void> {
  const current = await deps.store.get(findingId);
  if (current === undefined) throw new Error(`triage: finding vanished: ${findingId}`);
  const outcome = await transitionFinding(deps, {
    idempotencyKey,
    findingId,
    expectedVersion: current.version,
    actorId: command.actorId,
    role: TRIAGE_ROLE,
    to,
    correlationId: command.correlationId,
    reason,
    evidenceRefs,
  });
  if (outcome.kind !== "committed") throw new Error(`triage: transition to ${to} failed: ${outcome.kind}`);
}

async function recordDecision(
  deps: Dependencies,
  command: TriageFindingCommand,
  signal: FindingSignal,
  dedupKey: string,
  decision: TriageDecisionRecordKind,
  verdict: ReturnType<typeof decideTriage>,
  primaryFindingId: string | null,
  sightings: number,
  reason: string = verdict.reason,
): Promise<void> {
  const { classification } = verdict;
  await deps.triage.record({
    id: deps.ids.next(),
    findingId: signal.findingId,
    primaryFindingId,
    observationId: signal.observationId,
    dedupKey,
    decision,
    reason,
    policyVersion: TRIAGE_POLICY_VERSION,
    severity: classification.severity,
    confidence: classification.confidence,
    reproducibility: classification.reproducibility,
    customerImpact: classification.customerImpact,
    owner: classification.owner,
    sightings,
    actorId: command.actorId,
    correlationId: command.correlationId,
    decidedAt: deps.clock.now(),
  });
}
