import { POLICY_DECISION } from "./states.ts";
import { EVIDENCE_TARGETS, TRANSITIONS } from "./transitions.ts";
import type {
  CandidateRequest,
  Decision,
  Finding,
  ModelMeta,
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

const copyModel = (model: ModelMeta | undefined): { model?: ModelMeta } =>
  model === undefined
    ? {}
    : { model: Object.freeze({ modelId: model.modelId, promptVersion: model.promptVersion }) };

export const createCandidate = (request: CandidateRequest): Decision => {
  const fieldFault = checkFields(request.actorId, request.correlationId, request.reason);
  if (fieldFault !== undefined) return fieldFault;
  if (request.role !== "discovery") {
    return reject("role-not-authorised", `${request.role} may not create a Candidate`);
  }
  return {
    kind: "accepted",
    finding: Object.freeze({
      id: request.findingId,
      state: "Candidate",
      version: 1,
      createdAt: request.occurredAt,
    }),
    event: Object.freeze({
      findingId: request.findingId,
      sequence: 1,
      actorId: request.actorId,
      role: request.role,
      occurredAt: request.occurredAt,
      correlationId: request.correlationId,
      fromState: null,
      toState: "Candidate",
      reason: request.reason,
      policyDecision: POLICY_DECISION,
      evidenceRefs: Object.freeze([...request.evidenceRefs]),
    }),
  };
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

  return {
    kind: "accepted",
    finding: Object.freeze({
      id: current.id,
      state: request.to,
      version: current.version + 1,
      createdAt: current.createdAt,
    }),
    event: Object.freeze({
      findingId: current.id,
      sequence: current.version + 1,
      actorId: request.actorId,
      role: request.role,
      occurredAt: request.occurredAt,
      correlationId: request.correlationId,
      fromState: current.state,
      toState: request.to,
      reason: request.reason,
      policyDecision: POLICY_DECISION,
      evidenceRefs: Object.freeze([...request.evidenceRefs]),
      ...copyModel(request.model),
    }),
  };
};
