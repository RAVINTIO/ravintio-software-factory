// REGRESSION-CANDIDATE: covers idempotent replay, optimistic concurrency and role-denial security events of recordCandidate and transitionFinding, tagged for human review
import { describe, expect, it } from "vitest";
import {
  recordCandidate,
  transitionFinding,
  type CommitInput,
  type RecordCandidateCommand,
  type TransitionFindingCommand,
} from "@ravintio/application";
import { fakeDependencies } from "@ravintio/test-support";
import type { FindingState } from "@ravintio/domain";

type Deps = ReturnType<typeof fakeDependencies>;

const CANDIDATE_ID = "finding-1";

const discoveryCandidate = (key: string): RecordCandidateCommand => ({
  idempotencyKey: key,
  actorId: "worker-discovery",
  role: "discovery",
  correlationId: "corr-1",
  reason: "defect claim found",
  evidenceRefs: ["ev-1"],
});

const transition = (
  key: string,
  findingId: string,
  expectedVersion: number,
  to: FindingState,
  overrides: Partial<TransitionFindingCommand> = {},
): TransitionFindingCommand => ({
  idempotencyKey: key,
  findingId,
  expectedVersion,
  actorId: "worker-triage",
  role: "triage",
  to,
  correlationId: "corr-1",
  reason: "triage step",
  evidenceRefs: [],
  ...overrides,
});

// Candidate (version 1) -> Triaging (version 2)
async function seedTriaging(deps: Deps): Promise<void> {
  const created = await recordCandidate(deps, discoveryCandidate("k-create"));
  expect(created.kind).toBe("committed");
  const triaged = await transitionFinding(deps, transition("k-triage", CANDIDATE_ID, 1, "Triaging"));
  expect(triaged.kind).toBe("committed");
}

// Candidate -> Triaging -> Ready (version 3, with evidence)
async function seedReady(deps: Deps): Promise<void> {
  await seedTriaging(deps);
  const ready = await transitionFinding(
    deps,
    transition("k-ready", CANDIDATE_ID, 2, "Ready", { evidenceRefs: ["ev-2"] }),
  );
  expect(ready.kind).toBe("committed");
}

describe("req-003-transition-use-case: AC-1 stale version fails with a conflict", () => {
  it("returns version-conflict with expected version 1 and actual version 2 when the finding is at version 2", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);

    const outcome = await transitionFinding(
      deps,
      transition("k-stale", CANDIDATE_ID, 1, "Ready", { evidenceRefs: ["ev-2"] }),
    );

    expect(outcome).toEqual({ kind: "version-conflict", expectedVersion: 1, actualVersion: 2 });
  });

  it("leaves the store events unchanged after a stale request", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);
    const before = [...deps.store.allEvents()];

    await transitionFinding(deps, transition("k-stale", CANDIDATE_ID, 1, "Ready", { evidenceRefs: ["ev-2"] }));

    expect(deps.store.allEvents()).toEqual(before);
    expect(deps.store.allEvents()).toHaveLength(2);
  });

  it("keeps the stored finding at version 2 in state Triaging", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);

    await transitionFinding(deps, transition("k-stale", CANDIDATE_ID, 1, "Ready", { evidenceRefs: ["ev-2"] }));

    await expect(deps.store.get(CANDIDATE_ID)).resolves.toMatchObject({
      id: CANDIDATE_ID,
      state: "Triaging",
      version: 2,
    });
  });

  it("reports the version conflict before any domain rejection is evaluated", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);

    // Triaging -> PrOpen is not a listed transition; the stale version must still win.
    const outcome = await transitionFinding(deps, transition("k-stale-bad", CANDIDATE_ID, 1, "PrOpen"));

    expect(outcome).toEqual({ kind: "version-conflict", expectedVersion: 1, actualVersion: 2 });
  });

  it("sends no security event for a stale version", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);

    await transitionFinding(deps, transition("k-stale", CANDIDATE_ID, 1, "Ready", { evidenceRefs: ["ev-2"] }));

    expect(deps.security.events).toHaveLength(0);
  });
});

describe("req-003-transition-use-case: AC-2 repeated idempotency key replays", () => {
  it("returns an outcome deep-equal to the first outcome when the same key is repeated", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);
    const command = transition("k-ready", CANDIDATE_ID, 2, "Ready", { evidenceRefs: ["ev-2"] });

    const first = await transitionFinding(deps, command);
    const second = await transitionFinding(deps, command);

    expect(first.kind).toBe("committed");
    expect(second).toEqual(first);
  });

  it("does not grow the store event count when the same key is repeated", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);
    const command = transition("k-ready", CANDIDATE_ID, 2, "Ready", { evidenceRefs: ["ev-2"] });

    await transitionFinding(deps, command);
    const countAfterFirst = deps.store.allEvents().length;
    await transitionFinding(deps, command);

    expect(countAfterFirst).toBe(3);
    expect(deps.store.allEvents()).toHaveLength(countAfterFirst);
  });

  it("returns the first outcome for a repeated recordCandidate key and writes nothing new", async () => {
    const deps = fakeDependencies();
    const first = await recordCandidate(deps, discoveryCandidate("k-create"));
    const countAfterFirst = deps.store.allEvents().length;

    const second = await recordCandidate(deps, discoveryCandidate("k-create"));

    expect(second).toEqual(first);
    expect(deps.store.allEvents()).toHaveLength(countAfterFirst);
  });

  it("returns version-conflict when a new key carries the same payload after success", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);
    await transitionFinding(deps, transition("k-first", CANDIDATE_ID, 1, "Triaging"));

    // The first request with "k-first" already moved the finding to version 2, so expectedVersion 1 is stale.
    const outcome = await transitionFinding(deps, transition("k-second", CANDIDATE_ID, 1, "Triaging"));

    expect(outcome).toEqual({ kind: "version-conflict", expectedVersion: 1, actualVersion: 2 });
  });
});

describe("req-003-transition-use-case: AC-3 role denial reaches the sink", () => {
  it("returns role-not-authorised with a detail when triage requests InProgress from Ready", async () => {
    const deps = fakeDependencies();
    await seedReady(deps);

    const outcome = await transitionFinding(
      deps,
      transition("k-denied", CANDIDATE_ID, 3, "InProgress", { evidenceRefs: ["ev-3"] }),
    );

    expect(outcome).toMatchObject({ kind: "rejected", reason: "role-not-authorised" });
    expect(outcome).toHaveProperty("detail");
  });

  it("records exactly one security event with actor, role, finding id, target, correlation id and reason", async () => {
    const deps = fakeDependencies();
    await seedReady(deps);

    await transitionFinding(
      deps,
      transition("k-denied", CANDIDATE_ID, 3, "InProgress", { evidenceRefs: ["ev-3"] }),
    );

    expect(deps.security.events).toHaveLength(1);
    expect(deps.security.events[0]).toMatchObject({
      kind: "denied-transition",
      actorId: "worker-triage",
      role: "triage",
      findingId: CANDIDATE_ID,
      requestedState: "InProgress",
      correlationId: "corr-1",
      reason: "role-not-authorised",
    });
    expect(Number.isNaN(Date.parse(deps.security.events[0]!.occurredAt))).toBe(false);
  });

  it("writes no new event to the store when the role is denied", async () => {
    const deps = fakeDependencies();
    await seedReady(deps);
    const before = [...deps.store.allEvents()];

    await transitionFinding(
      deps,
      transition("k-denied", CANDIDATE_ID, 3, "InProgress", { evidenceRefs: ["ev-3"] }),
    );

    expect(deps.store.allEvents()).toEqual(before);
    expect(deps.store.allEvents()).toHaveLength(3);
  });

  it("sends no security event when the rejection is missing-reason", async () => {
    const deps = fakeDependencies();
    await recordCandidate(deps, discoveryCandidate("k-create"));

    const outcome = await transitionFinding(deps, transition("k-no-reason", CANDIDATE_ID, 1, "Triaging", { reason: "" }));

    expect(outcome).toMatchObject({ kind: "rejected", reason: "missing-reason" });
    expect(deps.security.events).toHaveLength(0);
  });

  it("sends no security event when the rejection is missing-evidence", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);

    const outcome = await transitionFinding(deps, transition("k-no-ev", CANDIDATE_ID, 2, "Ready", { evidenceRefs: [] }));

    expect(outcome).toMatchObject({ kind: "rejected", reason: "missing-evidence" });
    expect(deps.security.events).toHaveLength(0);
  });
});

describe("req-003-transition-use-case: invalid idempotency key and unknown finding", () => {
  it("returns invalid-command for an empty idempotency key and writes nothing", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);
    const before = [...deps.store.allEvents()];

    const outcome = await transitionFinding(deps, transition("", CANDIDATE_ID, 2, "Ready", { evidenceRefs: ["ev-2"] }));

    expect(outcome.kind).toBe("invalid-command");
    expect(deps.store.allEvents()).toEqual(before);
    expect(deps.security.events).toHaveLength(0);
  });

  it("returns invalid-command for a whitespace-only idempotency key", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);

    const outcome = await transitionFinding(deps, transition("   ", CANDIDATE_ID, 2, "Ready", { evidenceRefs: ["ev-2"] }));

    expect(outcome.kind).toBe("invalid-command");
  });

  it("returns not-found with the finding id when the finding does not exist", async () => {
    const deps = fakeDependencies();

    const outcome = await transitionFinding(deps, transition("k-missing", "finding-404", 1, "Triaging"));

    expect(outcome).toEqual({ kind: "not-found", findingId: "finding-404" });
    expect(deps.store.allEvents()).toHaveLength(0);
    expect(deps.security.events).toHaveLength(0);
  });
});

describe("req-003-transition-use-case: recordCandidate", () => {
  it("commits a Candidate at version 1 with sequence 1 when the discovery role records it", async () => {
    const deps = fakeDependencies();

    const outcome = await recordCandidate(deps, discoveryCandidate("k-create"));

    expect(outcome.kind).toBe("committed");
    if (outcome.kind !== "committed") throw new Error("expected committed");
    expect(outcome.finding).toMatchObject({ id: CANDIDATE_ID, state: "Candidate", version: 1 });
    expect(outcome.event).toMatchObject({ findingId: CANDIDATE_ID, sequence: 1, fromState: null, toState: "Candidate" });
  });

  it("returns invalid-command for an empty idempotency key and writes nothing", async () => {
    const deps = fakeDependencies();

    const outcome = await recordCandidate(deps, discoveryCandidate(""));

    expect(outcome.kind).toBe("invalid-command");
    expect(deps.store.allEvents()).toHaveLength(0);
    expect(deps.security.events).toHaveLength(0);
  });

  it("returns rejected role-not-authorised and sends one security event with requestedState Candidate for a non-discovery role", async () => {
    const deps = fakeDependencies();

    const outcome = await recordCandidate(deps, { ...discoveryCandidate("k-triage-create"), role: "triage" });

    expect(outcome).toMatchObject({ kind: "rejected", reason: "role-not-authorised" });
    expect(deps.store.allEvents()).toHaveLength(0);
    expect(deps.security.events).toHaveLength(1);
    expect(deps.security.events[0]).toMatchObject({
      kind: "denied-transition",
      role: "triage",
      requestedState: "Candidate",
      findingId: CANDIDATE_ID,
    });
  });
});

describe("req-003-transition-use-case: store commit contract", () => {
  it("returns version-conflict when expectedVersion 0 is used for an id that already exists", async () => {
    const deps = fakeDependencies();
    const created = await recordCandidate(deps, discoveryCandidate("k-create"));
    if (created.kind !== "committed") throw new Error("expected committed");

    const input: CommitInput = {
      finding: created.finding,
      event: created.event,
      expectedVersion: 0,
      idempotencyKey: "k-direct",
      outcome: created,
    };
    const result = await deps.store.commit(input);

    expect(result).toEqual({ kind: "version-conflict", actualVersion: 1 });
  });

  it("records the outcome under its idempotency key atomically with the finding and event", async () => {
    const deps = fakeDependencies();
    const finding = { id: "finding-99", state: "Candidate" as const, version: 1, createdAt: "2026-01-01T00:00:00.000Z" };
    const event = {
      findingId: "finding-99",
      sequence: 1,
      actorId: "worker-discovery",
      role: "discovery" as const,
      occurredAt: "2026-01-01T00:00:00.000Z",
      correlationId: "corr-1",
      fromState: null,
      toState: "Candidate" as const,
      reason: "defect claim found",
      policyDecision: "transition-table/v1",
      evidenceRefs: [],
    };
    const outcome = { kind: "committed" as const, finding, event };

    const result = await deps.store.commit({
      finding,
      event,
      expectedVersion: 0,
      idempotencyKey: "k-direct",
      outcome,
    });

    expect(result).toEqual({ kind: "ok" });
    await expect(deps.store.outcomeFor("k-direct")).resolves.toEqual(outcome);
    await expect(deps.store.get("finding-99")).resolves.toEqual(finding);
    await expect(deps.store.events("finding-99")).resolves.toEqual([event]);
  });
});

describe("req-003-transition-use-case: commit races and metadata", () => {
  const racingDeps = (): Deps => {
    const deps = fakeDependencies();
    const commit = deps.store.commit.bind(deps.store);
    deps.store.commit = async (input: CommitInput) => {
      const result = await commit(input);
      return result.kind === "ok" ? { kind: "version-conflict", actualVersion: input.expectedVersion + 1 } : result;
    };
    return deps;
  };

  it("maps a store conflict on transition commit to version-conflict", async () => {
    const deps = fakeDependencies();
    await recordCandidate(deps, discoveryCandidate("k-create"));
    const commit = deps.store.commit.bind(deps.store);
    deps.store.commit = async () => ({ kind: "version-conflict", actualVersion: 7 });
    const outcome = await transitionFinding(deps, transition("k-race", CANDIDATE_ID, 1, "Triaging"));
    expect(outcome).toEqual({ kind: "version-conflict", expectedVersion: 1, actualVersion: 7 });
    deps.store.commit = commit;
  });

  it("maps a store conflict on candidate commit to version-conflict", async () => {
    const outcome = await recordCandidate(racingDeps(), discoveryCandidate("k-create"));
    expect(outcome).toEqual({ kind: "version-conflict", expectedVersion: 0, actualVersion: 1 });
  });

  it("names the missing idempotency key in the invalid-command detail", async () => {
    const outcome = await recordCandidate(fakeDependencies(), discoveryCandidate(" "));
    expect(outcome).toEqual({ kind: "invalid-command", detail: "idempotency key is required" });
  });

  it("passes model metadata through to the candidate and transition events", async () => {
    const deps = fakeDependencies();
    const model = { modelId: "model-a", promptVersion: "triage/v1" };
    const created = await recordCandidate(deps, { ...discoveryCandidate("k-create"), model });
    const triaged = await transitionFinding(deps, transition("k-triage", CANDIDATE_ID, 1, "Triaging", { model }));
    expect(created.kind === "committed" && created.event.model).toEqual(model);
    expect(triaged.kind === "committed" && triaged.event.model).toEqual(model);
  });

  it("omits model metadata from events when the command has none", async () => {
    const deps = fakeDependencies();
    const created = await recordCandidate(deps, discoveryCandidate("k-create"));
    expect(created.kind === "committed" && Object.hasOwn(created.event, "model")).toBe(false);
  });
});
