import type { FindingState, Role } from "@ravintio/domain";
import { recordCandidate } from "./record-candidate.ts";
import type { Dependencies, Outcome } from "./ports.ts";
import { transitionFinding } from "./transition-finding.ts";

export type DemoStep = {
  readonly actorId: string;
  readonly role: Role;
  readonly to: FindingState;
  readonly reason: string;
  readonly evidenceRefs: readonly string[];
};

export const DEMO_STEPS: readonly DemoStep[] = [
  {
    actorId: "demo-triage",
    role: "triage",
    to: "Triaging",
    reason: "demo: begin triage",
    evidenceRefs: [],
  },
  {
    actorId: "demo-triage",
    role: "triage",
    to: "Ready",
    reason: "demo: triage accepted",
    evidenceRefs: ["demo://evidence/triage"],
  },
  {
    actorId: "demo-fixer",
    role: "fixer",
    to: "InProgress",
    reason: "demo: fix started",
    evidenceRefs: [],
  },
  {
    actorId: "demo-fixer",
    role: "fixer",
    to: "PrOpen",
    reason: "demo: pull request opened",
    evidenceRefs: ["demo://evidence/pr"],
  },
];

export type DemoResult = {
  readonly exitCode: 0 | 1;
  readonly lines: readonly string[];
};

const CORRELATION_ID = "demo-walk";

const fail = (lines: readonly string[], outcome: Outcome): DemoResult => ({
  exitCode: 1,
  lines: [...lines, JSON.stringify({ error: outcome })],
});

export async function runDemoWalk(
  deps: Dependencies,
  steps: readonly DemoStep[] = DEMO_STEPS,
): Promise<DemoResult> {
  const lines: string[] = [];

  let outcome: Outcome = await recordCandidate(deps, {
    idempotencyKey: "demo-0",
    actorId: "demo-discovery",
    role: "discovery",
    correlationId: CORRELATION_ID,
    reason: "demo: discovered candidate",
    evidenceRefs: [],
  });
  if (outcome.kind !== "committed") return fail(lines, outcome);
  lines.push(JSON.stringify(outcome.event));
  let finding = outcome.finding;

  for (const [index, step] of steps.entries()) {
    outcome = await transitionFinding(deps, {
      idempotencyKey: `demo-${index + 1}`,
      findingId: finding.id,
      expectedVersion: finding.version,
      actorId: step.actorId,
      role: step.role,
      to: step.to,
      correlationId: CORRELATION_ID,
      reason: step.reason,
      evidenceRefs: step.evidenceRefs,
    });
    if (outcome.kind !== "committed") return fail(lines, outcome);
    lines.push(JSON.stringify(outcome.event));
    finding = outcome.finding;
  }

  return { exitCode: 0, lines };
}
