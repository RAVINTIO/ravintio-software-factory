import type { FindingState, Role } from "./states.ts";

export type TransitionRule = {
  readonly from: FindingState | null;
  readonly to: FindingState;
  readonly role: Role;
};

export const TRANSITIONS: readonly TransitionRule[] = [
  { from: null, to: "Candidate", role: "discovery" },
  { from: "Candidate", to: "Triaging", role: "triage" },
  { from: "Triaging", to: "Duplicate", role: "triage" },
  { from: "Triaging", to: "Rejected", role: "triage" },
  { from: "Triaging", to: "Ready", role: "triage" },
  { from: "Ready", to: "InProgress", role: "fixer" },
  { from: "InProgress", to: "PrOpen", role: "fixer" },
  { from: "InProgress", to: "Blocked", role: "fixer" },
  { from: "PrOpen", to: "HumanDecision", role: "human" },
  { from: "HumanDecision", to: "Resolved", role: "human" },
  { from: "HumanDecision", to: "Blocked", role: "human" },
];

export const EVIDENCE_TARGETS: readonly FindingState[] = ["Ready", "PrOpen"];
