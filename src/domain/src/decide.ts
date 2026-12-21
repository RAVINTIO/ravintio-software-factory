import { POLICY_DECISION } from "./states.ts";
import type { FindingState, Role } from "./states.ts";
import { EVIDENCE_TARGETS, TRANSITIONS } from "./transitions.ts";
import type {
  Accepted,
  CandidateRequest,
  Decision,
  Finding,
  ModelMetadata,
  Rejected,
  RejectionReason,
  TransitionRequest,
} from "./types.ts";

const reject = (reason: RejectionReason, detail: string): Rejected => ({
  kind: "rejected",
  reason,
  detail,
});

const checkFields = (
  actorId: string,
  correlationId: string,
  reason: string,
): Rejected | undefined => {
  if (actorId.trim() === "") return reject("missing-actor", "actor id is required");
  if (correlationId.trim() === "") {
    return reject("missing-correlation", "correlation id is required");
  }
  if (reason.trim() === "") return reject("missing-reason", "reason is required");
  return undefined;
};

const copyModel = (model: ModelMetadata | undefined): { model?: ModelMetadata } =>
  model === undefined
    ? {}
    : { model: Object.freeze({ modelId: model.modelId, promptVersion: model.promptVersion }) };

type Acceptance = {
  readonly findingId: string;
  readonly findingState: FindingState;
  readonly createdAt: string;
  readonly sequence: number;
  readonly fromState: FindingState | null;
  readonly actorId: string;
  readonly role: Role;
  readonly occurredAt: string;
  readonly correlationId: string;
  readonly reason: string;
  readonly evidenceRefs: readonly string[];
  readonly model?: ModelMetadata | undefined;
};

const accept = (a: Acceptance): Accepted => ({
  kind: "accepted",
  finding: Object.freeze({
    id: a.findingId,
    state: a.findingState,
    version: a.sequence,
    createdAt: a.createdAt,
  }),
  event: Object.freeze({
    findingId: a.findingId,
    sequence: a.sequence,
    actorId: a.actorId,
    role: a.role,
    occurredAt: a.occurredAt,
    correlationId: a.correlationId,
    fromState: a.fromState,
    toState: a.findingState,
    reason: a.reason,
    policyDecision: POLICY_DECISION,
    evidenceRefs: Object.freeze([...a.evidenceRefs]),
    ...copyModel(a.model),
  }),
});

export const createCandidate = (request: CandidateRequest): Decision => {
  const fieldFault = checkFields(request.actorId, request.correlationId, request.reason);
  if (fieldFault !== undefined) return fieldFault;
  if (request.role !== "discovery") {
    return reject("role-not-authorised", `${request.role} may not create a Candidate`);
  }
  return accept({
    findingId: request.findingId,
    findingState: "Candidate",
    createdAt: request.occurredAt,
    sequence: 1,
    fromState: null,
    actorId: request.actorId,
    role: request.role,
    occurredAt: request.occurredAt,
    correlationId: request.correlationId,
    reason: request.reason,
    evidenceRefs: request.evidenceRefs,
    model: request.model,
  });
};

export const decideTransition = (current: Finding, request: TransitionRequest): Decision => {
  const fieldFault = checkFields(request.actorId, request.correlationId, request.reason);
  if (fieldFault !== undefined) return fieldFault;

  const rule = TRANSITIONS.find((r) => r.from === current.state && r.to === request.to);
  if (rule === undefined) {
    return reject("unknown-transition", `no listed transition from ${current.state} to ${request.to}`);
  }
  if (rule.role !== request.role) {
    return reject(
      "role-not-authorised",
      `${request.role} may not move ${current.state} to ${request.to}; ${rule.role} may`,
    );
  }
  if (EVIDENCE_TARGETS.includes(request.to) && request.evidenceRefs.length === 0) {
    return reject("missing-evidence", `${request.to} needs at least one evidence reference`);
  }

  return accept({
    findingId: current.id,
    findingState: request.to,
    createdAt: current.createdAt,
    sequence: current.version + 1,
    fromState: current.state,
    actorId: request.actorId,
    role: request.role,
    occurredAt: request.occurredAt,
    correlationId: request.correlationId,
    reason: request.reason,
    evidenceRefs: request.evidenceRefs,
    model: request.model,
  });
};
