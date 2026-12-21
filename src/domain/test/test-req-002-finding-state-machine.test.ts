// REGRESSION-CANDIDATE: covers the finding transition table, role authority, rejection order and frozen transition events, tagged for human review
import { describe, expect, it } from "vitest";
import {
  FINDING_STATES,
  POLICY_DECISION,
  ROLES,
  TRANSITIONS,
  createCandidate,
  decideTransition,
  type Accepted,
  type CandidateRequest,
  type Decision,
  type Finding,
  type FindingState,
  type Rejected,
  type RejectionReason,
  type Role,
  type TransitionRequest,
} from "../src/index.ts";

type Rule = readonly [from: FindingState | null, to: FindingState, role: Role];
type ListedRule = readonly [from: FindingState, to: FindingState, role: Role];

// Independent copy of the table in plan/_archive/0000001-walking-skeleton-2026-12-21/design.md. The test does not read the implementation's table.
const LISTED: readonly Rule[] = [
  [null, "Candidate", "discovery"],
  ["Candidate", "Triaging", "triage"],
  ["Triaging", "Duplicate", "triage"],
  ["Triaging", "Rejected", "triage"],
  ["Triaging", "Ready", "triage"],
  ["Ready", "InProgress", "fixer"],
  ["InProgress", "PrOpen", "fixer"],
  ["InProgress", "Blocked", "fixer"],
  ["PrOpen", "HumanDecision", "human"],
  ["HumanDecision", "Resolved", "human"],
  ["HumanDecision", "Blocked", "human"],
];

const LISTED_FROM: readonly ListedRule[] = LISTED.filter(
  (rule): rule is ListedRule => rule[0] !== null,
);

const EVIDENCE_TARGETS: readonly FindingState[] = ["Ready", "PrOpen"];
const BLANKS = ["", " ", "\t\n"] as const;
const OCCURRED = "2026-02-01T09:00:00.000Z";
const CREATED = "2026-01-01T00:00:00.000Z";
const MODEL = { modelId: "model-x", promptVersion: "prompt-1" };

const isListed = (from: FindingState, to: FindingState): boolean =>
  LISTED_FROM.some(([f, t]) => f === from && t === to);

const UNLISTED_PAIRS = FINDING_STATES.flatMap((from) =>
  FINDING_STATES.map((to) => [from, to] as const),
).filter(([from, to]) => !isListed(from, to));

const UNLISTED_CASES = UNLISTED_PAIRS.flatMap(([from, to]) =>
  ROLES.map((role) => ({ from, to, role })),
);

const WRONG_ROLE_CASES = LISTED_FROM.flatMap(([from, to, role]) =>
  ROLES.filter((other) => other !== role).map((other) => ({ from, to, role: other })),
);

const BLANK_FIELD_CASES: ReadonlyArray<{
  readonly field: string;
  readonly blank: string;
  readonly override: Partial<TransitionRequest>;
  readonly reason: RejectionReason;
}> = BLANKS.flatMap((blank) => [
  { field: "actorId", blank: JSON.stringify(blank), override: { actorId: blank }, reason: "missing-actor" as const },
  { field: "correlationId", blank: JSON.stringify(blank), override: { correlationId: blank }, reason: "missing-correlation" as const },
  { field: "reason", blank: JSON.stringify(blank), override: { reason: blank }, reason: "missing-reason" as const },
]);

const ORDER_CASES: ReadonlyArray<{
  readonly name: string;
  readonly from: FindingState;
  readonly override: Partial<TransitionRequest>;
  readonly reason: RejectionReason;
}> = [
  { name: "missing actor beats unknown transition", from: "Candidate", override: { actorId: " ", to: "Blocked", role: "human" }, reason: "missing-actor" },
  { name: "missing correlation beats wrong role", from: "Triaging", override: { correlationId: "", to: "Ready", role: "fixer" }, reason: "missing-correlation" },
  { name: "missing reason beats unknown transition", from: "Candidate", override: { reason: "", to: "Resolved", role: "human" }, reason: "missing-reason" },
  { name: "unknown transition beats missing evidence", from: "Candidate", override: { to: "Ready", role: "fixer", evidenceRefs: [] }, reason: "unknown-transition" },
  { name: "wrong role beats missing evidence", from: "Triaging", override: { to: "Ready", role: "fixer", evidenceRefs: [] }, reason: "role-not-authorised" },
  { name: "missing actor beats missing evidence", from: "Triaging", override: { to: "Ready", role: "triage", evidenceRefs: [], actorId: "" }, reason: "missing-actor" },
];

const finding = (state: FindingState, version = 3): Finding => ({
  id: "finding-1",
  state,
  version,
  createdAt: CREATED,
});

const transition = (overrides: Partial<TransitionRequest> = {}): TransitionRequest => ({
  actorId: "worker-7",
  role: "triage",
  to: "Triaging",
  occurredAt: OCCURRED,
  correlationId: "corr-42",
  reason: "stage complete",
  evidenceRefs: ["evidence-1"],
  ...overrides,
});

const candidate = (overrides: Partial<CandidateRequest> = {}): CandidateRequest => ({
  findingId: "finding-1",
  actorId: "scout-1",
  role: "discovery",
  occurredAt: OCCURRED,
  correlationId: "corr-42",
  reason: "new defect claim",
  evidenceRefs: ["evidence-1"],
  ...overrides,
});

const expectAccepted = (decision: Decision): Accepted => {
  expect(decision.kind).toBe("accepted");
  return decision as Accepted;
};

const expectRejected = (decision: Decision, reason: RejectionReason): Rejected => {
  expect(decision.kind).toBe("rejected");
  const rejected = decision as Rejected;
  expect(rejected.reason).toBe(reason);
  expect(typeof rejected.detail).toBe("string");
  expect(rejected.detail.length).toBeGreaterThan(0);
  return rejected;
};

describe("req-002-finding-state-machine: finding transitions", () => {
  describe("AC-1: listed transitions pass for their role", () => {
    it("exports the ten states, the four roles, and the policy id", () => {
      expect([...FINDING_STATES]).toEqual([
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
      ]);
      expect([...ROLES]).toEqual(["discovery", "triage", "fixer", "human"]);
      expect(POLICY_DECISION).toBe("transition-table/v1");
    });

    it("holds exactly the eleven listed rules", () => {
      const sortRows = (rows: readonly unknown[]): string[] =>
        rows.map((row) => JSON.stringify(row)).sort();
      expect(TRANSITIONS).toHaveLength(11);
      expect(sortRows(TRANSITIONS.map((rule) => [rule.from, rule.to, rule.role]))).toEqual(
        sortRows(LISTED.map((rule) => [...rule])),
      );
    });

    it("creates a Candidate at version 1 with its first event", () => {
      const decision = expectAccepted(createCandidate(candidate()));
      expect(decision.finding).toEqual({
        id: "finding-1",
        state: "Candidate",
        version: 1,
        createdAt: OCCURRED,
      });
      expect(decision.event.sequence).toBe(1);
      expect(decision.event.fromState).toBeNull();
      expect(decision.event.toState).toBe("Candidate");
      expect(decision.event.policyDecision).toBe(POLICY_DECISION);
    });

    it("copies every candidate request field into the first event", () => {
      const model = { modelId: "model-a", promptVersion: "discovery/v1" };
      const decision = expectAccepted(createCandidate(candidate({ model })));
      expect(decision.event).toEqual({
        findingId: "finding-1",
        sequence: 1,
        actorId: "scout-1",
        role: "discovery",
        occurredAt: OCCURRED,
        correlationId: "corr-42",
        fromState: null,
        toState: "Candidate",
        reason: "new defect claim",
        policyDecision: POLICY_DECISION,
        evidenceRefs: ["evidence-1"],
        model,
      });
      expect(Object.isFrozen(decision.event.model)).toBe(true);
    });

    it("omits model from the first event when the candidate request has none", () => {
      const decision = expectAccepted(createCandidate(candidate()));
      expect(Object.hasOwn(decision.event, "model")).toBe(false);
    });

    it("keeps the authority table frozen", () => {
      expect(Object.isFrozen(TRANSITIONS)).toBe(true);
      expect(TRANSITIONS.every((rule) => Object.isFrozen(rule))).toBe(true);
    });

    it.each(LISTED_FROM.map(([from, to, role]) => ({ from, to, role })))(
      "accepts $from -> $to for role $role, raising the version by 1 and naming both states",
      ({ from, to, role }) => {
        const decision = expectAccepted(decideTransition(finding(from, 3), transition({ role, to })));
        expect(decision.finding.state).toBe(to);
        expect(decision.finding.version).toBe(4);
        expect(decision.event.sequence).toBe(4);
        expect(decision.event.fromState).toBe(from);
        expect(decision.event.toState).toBe(to);
      },
    );

    it("keeps the finding identity and copies every request field into the event", () => {
      const decision = expectAccepted(
        decideTransition(finding("Candidate", 3), transition({ role: "triage", to: "Triaging", model: MODEL })),
      );
      expect(decision.finding.id).toBe("finding-1");
      expect(decision.finding.createdAt).toBe(CREATED);
      expect(decision.event).toEqual({
        findingId: "finding-1",
        sequence: 4,
        actorId: "worker-7",
        role: "triage",
        occurredAt: OCCURRED,
        correlationId: "corr-42",
        fromState: "Candidate",
        toState: "Triaging",
        reason: "stage complete",
        policyDecision: POLICY_DECISION,
        evidenceRefs: ["evidence-1"],
        model: MODEL,
      });
    });

    it("omits the model property from the event when the request gives none", () => {
      const decision = expectAccepted(
        decideTransition(finding("Candidate"), transition({ role: "triage", to: "Triaging" })),
      );
      expect("model" in decision.event).toBe(false);
    });

    it("is pure: repeated calls match, and the event shares no array with the request", () => {
      const evidence = ["evidence-1"];
      const request = transition({ role: "triage", to: "Triaging", evidenceRefs: evidence });
      const current = finding("Candidate");
      const first = decideTransition(current, request);
      const second = decideTransition(current, request);
      expect(second).toEqual(first);

      const firstAccepted = expectAccepted(first);
      expect(firstAccepted.event.evidenceRefs).not.toBe(evidence);
      evidence.push("evidence-2");
      expect(firstAccepted.event.evidenceRefs).toEqual(["evidence-1"]);
      expect(current).toEqual(finding("Candidate"));
    });
  });

  describe("AC-2: every other request fails with a named reason", () => {
    it.each(UNLISTED_CASES)(
      "rejects $from -> $to sent as $role with unknown-transition and keeps the finding",
      ({ from, to, role }) => {
        const current = finding(from);
        const before = structuredClone(current);
        expectRejected(decideTransition(current, transition({ role, to })), "unknown-transition");
        expect(current).toEqual(before);
      },
    );

    it.each(WRONG_ROLE_CASES)(
      "rejects $from -> $to sent as $role with role-not-authorised and keeps the finding",
      ({ from, to, role }) => {
        const current = finding(from);
        const before = structuredClone(current);
        expectRejected(decideTransition(current, transition({ role, to })), "role-not-authorised");
        expect(current).toEqual(before);
      },
    );

    it.each(ROLES.filter((role) => role !== "discovery").map((role) => ({ role })))(
      "rejects createCandidate sent as $role with role-not-authorised and keeps the request",
      ({ role }) => {
        const request = candidate({ role });
        const before = structuredClone(request);
        expectRejected(createCandidate(request), "role-not-authorised");
        expect(request).toEqual(before);
      },
    );

    it.each(BLANK_FIELD_CASES)(
      "rejects $field set to $blank with $reason and keeps the finding",
      ({ override, reason }) => {
        const current = finding("Candidate");
        const before = structuredClone(current);
        expectRejected(
          decideTransition(current, transition({ role: "triage", to: "Triaging", ...override })),
          reason,
        );
        expect(current).toEqual(before);
      },
    );

    it.each(BLANK_FIELD_CASES)(
      "rejects createCandidate with $field set to $blank as $reason and keeps the request",
      ({ override, reason }) => {
        const request = candidate(override);
        const before = structuredClone(request);
        expectRejected(createCandidate(request), reason);
        expect(request).toEqual(before);
      },
    );

    it.each(ORDER_CASES)("$name", ({ from, override, reason }) => {
      const current = finding(from);
      const before = structuredClone(current);
      expectRejected(decideTransition(current, transition(override)), reason);
      expect(current).toEqual(before);
    });

    it.each(
      LISTED_FROM.filter(([, to]) => EVIDENCE_TARGETS.includes(to)).map(([from, to, role]) => ({
        from,
        to,
        role,
      })),
    )("rejects $from -> $to with no evidence as missing-evidence and keeps the finding", ({ from, to, role }) => {
      const current = finding(from);
      const before = structuredClone(current);
      expectRejected(decideTransition(current, transition({ role, to, evidenceRefs: [] })), "missing-evidence");
      expect(current).toEqual(before);
    });

    it.each(
      LISTED_FROM.filter(([, to]) => !EVIDENCE_TARGETS.includes(to)).map(([from, to, role]) => ({
        from,
        to,
        role,
      })),
    )("accepts $from -> $to with zero evidence references", ({ from, to, role }) => {
      expectAccepted(decideTransition(finding(from), transition({ role, to, evidenceRefs: [] })));
    });

    it("accepts createCandidate with zero evidence references", () => {
      expectAccepted(createCandidate(candidate({ evidenceRefs: [] })));
    });
  });

  describe("AC-3: events are complete and frozen", () => {
    const acceptedReady = (): Accepted =>
      expectAccepted(
        decideTransition(finding("Triaging"), transition({ role: "triage", to: "Ready", model: MODEL })),
      );

    const expectedEvent = {
      findingId: "finding-1",
      sequence: 4,
      actorId: "worker-7",
      role: "triage",
      occurredAt: OCCURRED,
      correlationId: "corr-42",
      fromState: "Triaging",
      toState: "Ready",
      reason: "stage complete",
      policyDecision: POLICY_DECISION,
      evidenceRefs: ["evidence-1"],
      model: MODEL,
    };

    it("freezes the event, its evidence list, its model, and the returned finding", () => {
      const { event, finding: next } = acceptedReady();
      expect(Object.isFrozen(event)).toBe(true);
      expect(Object.isFrozen(event.evidenceRefs)).toBe(true);
      expect(event.model).toBeDefined();
      expect(Object.isFrozen(event.model)).toBe(true);
      expect(Object.isFrozen(next)).toBe(true);
    });

    it("throws TypeError on any event field write and keeps every required field", () => {
      const { event } = acceptedReady();
      const writable = event as unknown as Record<string, unknown>;
      for (const key of Object.keys(expectedEvent)) {
        expect(() => {
          writable[key] = "changed";
        }, key).toThrow(TypeError);
      }
      expect(event).toEqual(expectedEvent);
    });

    it("throws TypeError when the evidence list is pushed to or indexed", () => {
      const { event } = acceptedReady();
      const refs = event.evidenceRefs as string[];
      expect(() => refs.push("evidence-2")).toThrow(TypeError);
      expect(() => {
        refs[0] = "evidence-9";
      }).toThrow(TypeError);
      expect(event.evidenceRefs).toEqual(["evidence-1"]);
    });

    it("throws TypeError when the model metadata is assigned", () => {
      const { event } = acceptedReady();
      const model = event.model as unknown as Record<string, unknown>;
      expect(() => {
        model["modelId"] = "other-model";
      }).toThrow(TypeError);
      expect(event.model).toEqual(MODEL);
    });

    it("throws TypeError when the returned finding is assigned", () => {
      const { finding: next } = acceptedReady();
      const writable = next as unknown as Record<string, unknown>;
      expect(() => {
        writable["version"] = 99;
      }).toThrow(TypeError);
      expect(next.version).toBe(4);
    });
  });
});
