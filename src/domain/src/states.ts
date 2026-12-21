export const FINDING_STATES = [
  "Candidate",
  "Triaging",
  "Duplicate",
  "Rejected",
  "Ready",
  "InProgress",
  "PrOpen",
  "HumanDecision",
  "Resolved",
  "Blocked",
] as const;

export type FindingState = (typeof FINDING_STATES)[number];

export const ROLES = ["discovery", "triage", "fixer", "human"] as const;

export type Role = (typeof ROLES)[number];

export const POLICY_DECISION = "transition-table/v1" as const;
