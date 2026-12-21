import type { FindingState, Role } from "./states.ts";

export type Finding = {
  readonly id: string;
  readonly state: FindingState;
  readonly version: number;
  readonly createdAt: string;
};

export type ModelMetadata = {
  readonly modelId: string;
  readonly promptVersion: string;
};

export type TransitionRequest = {
  readonly actorId: string;
  readonly role: Role;
  readonly to: FindingState;
  readonly occurredAt: string;
  readonly correlationId: string;
  readonly reason: string;
  readonly evidenceRefs: readonly string[];
  readonly model?: ModelMetadata;
};

export type CandidateRequest = {
  readonly findingId: string;
  readonly actorId: string;
  readonly role: Role;
  readonly occurredAt: string;
  readonly correlationId: string;
  readonly reason: string;
  readonly evidenceRefs: readonly string[];
  readonly model?: ModelMetadata;
};

export type TransitionEvent = {
  readonly findingId: string;
  readonly sequence: number;
  readonly actorId: string;
  readonly role: Role;
  readonly occurredAt: string;
  readonly correlationId: string;
  readonly fromState: FindingState | null;
  readonly toState: FindingState;
  readonly reason: string;
  readonly policyDecision: string;
  readonly evidenceRefs: readonly string[];
  readonly model?: ModelMetadata;
};

export type RejectionReason =
  | "unknown-transition"
  | "role-not-authorised"
  | "missing-actor"
  | "missing-correlation"
  | "missing-reason"
  | "missing-evidence";

export type Accepted = {
  readonly kind: "accepted";
  readonly finding: Finding;
  readonly event: TransitionEvent;
};

export type Rejected = {
  readonly kind: "rejected";
  readonly reason: RejectionReason;
  readonly detail: string;
};

export type Decision = Accepted | Rejected;
