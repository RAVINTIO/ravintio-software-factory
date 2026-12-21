import type { CoverageEntry, Level } from "./catalogue.ts";
import type { NormalisedSignal, SignalCategory } from "./signals.ts";

export const TRIAGE_POLICY_VERSION = "triage-policy/v1";

export const SEVERITIES = Object.freeze(["medium", "high", "critical"] as const);
export type Severity = (typeof SEVERITIES)[number];

export type Confidence = "low" | "medium" | "high";
export type Reproducibility = "once" | "repeated";

export type TriageClassification = {
  readonly severity: Severity;
  readonly confidence: Confidence;
  readonly reproducibility: Reproducibility;
  readonly customerImpact: Level | null;
  readonly owner: string | null;
};

export type TriageDecisionKind = "promote" | "defer" | "reject";

export type TriageReason =
  | "unknown-entry"
  | "empty-message"
  | "severity-threshold-met"
  | "repeat-threshold-met"
  | "below-threshold";

export type TriageVerdict = {
  readonly policyVersion: typeof TRIAGE_POLICY_VERSION;
  readonly decision: TriageDecisionKind;
  readonly reason: TriageReason;
  readonly classification: TriageClassification;
};

export type TriageInput = {
  readonly normalised: NormalisedSignal;
  readonly entry: CoverageEntry | undefined;
  readonly sightings: number;
};

const SEVERITY_BY_CATEGORY: Readonly<Record<SignalCategory, Severity>> = Object.freeze({
  "page-crash": "critical",
  "navigation-failure": "high",
  "page-error": "high",
  "server-error": "high",
  timeout: "medium",
  "client-error": "medium",
  "request-failure": "medium",
  "console-error": "medium",
});

// Sightings below 1 or not an integer count as one sighting.
function effectiveSightings(sightings: number): number {
  return Number.isInteger(sightings) && sightings >= 1 ? sightings : 1;
}

export function classifySignal(
  normalised: NormalisedSignal,
  entry: CoverageEntry | undefined,
  sightings: number,
): TriageClassification {
  const count = effectiveSightings(sightings);
  const classification: TriageClassification = {
    severity: SEVERITY_BY_CATEGORY[normalised.category],
    confidence: count >= 3 ? "high" : count === 2 ? "medium" : "low",
    reproducibility: count === 1 ? "once" : "repeated",
    customerImpact: entry === undefined ? null : entry.traffic,
    owner: entry === undefined ? null : entry.owner,
  };
  return Object.freeze(classification);
}

function isEmptyMessage(normalised: NormalisedSignal): boolean {
  const emptiable = normalised.category === "page-error" || normalised.category === "console-error";
  return emptiable && normalised.message === "";
}

export function decideTriage(input: TriageInput): TriageVerdict {
  const classification = classifySignal(input.normalised, input.entry, input.sightings);
  const count = effectiveSightings(input.sightings);
  const { severity, customerImpact } = classification;

  let decision: TriageDecisionKind;
  let reason: TriageReason;
  if (input.entry === undefined) {
    decision = "reject";
    reason = "unknown-entry";
  } else if (isEmptyMessage(input.normalised)) {
    decision = "reject";
    reason = "empty-message";
  } else if ((severity === "critical" || severity === "high") && count >= 2) {
    decision = "promote";
    reason = "severity-threshold-met";
  } else if (severity === "medium" && count >= 3 && (customerImpact === "medium" || customerImpact === "high")) {
    decision = "promote";
    reason = "repeat-threshold-met";
  } else {
    decision = "defer";
    reason = "below-threshold";
  }

  const verdict: TriageVerdict = {
    policyVersion: TRIAGE_POLICY_VERSION,
    decision,
    reason,
    classification,
  };
  return Object.freeze(verdict);
}
