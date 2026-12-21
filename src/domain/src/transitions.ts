import type { FindingState, Role } from "./states.ts";

export type TransitionRule = {
  readonly from: FindingState | null;
  readonly to: FindingState;
  readonly role: Role;
};

const rule = (from: FindingState | null, to: FindingState, role: Role): TransitionRule =>
  Object.freeze({ from, to, role });

export const TRANSITIONS: readonly TransitionRule[] = Object.freeze([
  rule(null, "Candidate", "discovery"),
  rule("Candidate", "Triaging", "triage"),
  rule("Triaging", "Duplicate", "triage"),
  rule("Triaging", "Rejected", "triage"),
  rule("Triaging", "Ready", "triage"),
  rule("Ready", "InProgress", "fixer"),
  rule("InProgress", "PrOpen", "fixer"),
  rule("InProgress", "Blocked", "fixer"),
  rule("PrOpen", "HumanDecision", "human"),
  rule("HumanDecision", "Resolved", "human"),
  rule("HumanDecision", "Blocked", "human"),
]);

export const EVIDENCE_TARGETS: readonly FindingState[] = Object.freeze(["Ready", "PrOpen"]);
