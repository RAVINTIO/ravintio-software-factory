import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type {
  CommitInput,
  CoverageSelection,
  CoverageSelectionStore,
  EvidenceStore,
  FindingSignal,
  FindingSignalStore,
  FindingStore,
  LeaseStore,
  ModelCall,
  ModelCallStore,
  Observation,
  ObservationStore,
  Outcome,
  TriageDecision,
  TriageStore,
  Checkpoint,
  WorkerControlEvent,
  WorkerStore,
} from "@ravintio/application";
import type { SelectionRationale } from "@ravintio/domain";
import {
  POLICY_DECISION,
  createCandidate,
  type Finding,
  type FindingState,
  type Lease,
  type ModelMetadata,
  type TransitionEvent,
} from "@ravintio/domain";

type Made<S> = { store: S; close?: () => Promise<void> };

const T0 = "2026-01-01T00:00:00.000Z";
const T1 = "2026-01-01T00:00:01.000Z";
const FINDING_ID = "finding-1";

function candidate(model?: ModelMetadata): { finding: Finding; event: TransitionEvent } {
  const decision = createCandidate({
    findingId: FINDING_ID,
    actorId: "worker-discovery",
    role: "discovery",
    occurredAt: T0,
    correlationId: "corr-1",
    reason: "defect claim found",
    evidenceRefs: ["ev-1"],
    ...(model === undefined ? {} : { model }),
  });
  if (decision.kind !== "accepted") {
    throw new Error(`candidate rejected: ${decision.reason}`);
  }
  return { finding: decision.finding, event: decision.event };
}

// Builds the commit for a transition from `fromState` to `toState` that moves the finding from
// `expectedVersion` to `expectedVersion + 1`.
function transitionCommit(
  expectedVersion: number,
  fromState: FindingState,
  toState: FindingState,
  idempotencyKey: string,
): CommitInput {
  const finding: Finding = {
    id: FINDING_ID,
    state: toState,
    version: expectedVersion + 1,
    createdAt: T0,
  };
  const event: TransitionEvent = {
    findingId: FINDING_ID,
    sequence: expectedVersion + 1,
    actorId: "worker-triage",
    role: "triage",
    occurredAt: T1,
    correlationId: "corr-2",
    fromState,
    toState,
    reason: "triaged",
    policyDecision: POLICY_DECISION,
    evidenceRefs: ["ev-2"],
  };
  const outcome: Outcome = { kind: "committed", finding, event };
  return { finding, event, expectedVersion, idempotencyKey, outcome };
}

function candidateCommit(idempotencyKey: string, model?: ModelMetadata): CommitInput {
  const { finding, event } = candidate(model);
  return {
    finding,
    event,
    expectedVersion: 0,
    idempotencyKey,
    outcome: { kind: "committed", finding, event },
  };
}

export function findingStoreContract(
  name: string,
  makeStore: () => Promise<Made<FindingStore>>,
): void {
  describe(`req-007 ${name} finding store contract`, () => {
    let current: Made<FindingStore>;

    beforeEach(async () => {
      current = await makeStore();
    });

    afterEach(async () => {
      await current.close?.();
    });

    it("req-007 get returns undefined for an unknown finding", async () => {
      expect(await current.store.get("unknown-finding")).toBeUndefined();
    });

    it("req-007 commit at expected version 0 inserts the finding and its event", async () => {
      const commit = candidateCommit("k-create");

      const result = await current.store.commit(commit);

      expect(result).toEqual({ kind: "ok" });
      expect(await current.store.get(FINDING_ID)).toEqual(commit.finding);
      expect(await current.store.events(FINDING_ID)).toEqual([commit.event]);
    });

    it("req-007 outcomeFor returns the stored outcome by idempotency key", async () => {
      const commit = candidateCommit("k-create");
      await current.store.commit(commit);

      expect(await current.store.outcomeFor("k-create")).toEqual(commit.outcome);
      expect(await current.store.outcomeFor("k-missing")).toBeUndefined();
    });

    it("req-007 commit with a stale expected version returns version-conflict and changes nothing", async () => {
      await current.store.commit(candidateCommit("k-create"));
      const stale = transitionCommit(0, "Candidate", "Triaging", "k-stale");

      const result = await current.store.commit(stale);

      expect(result).toEqual({ kind: "version-conflict", actualVersion: 1 });
      expect((await current.store.get(FINDING_ID))?.version).toBe(1);
      expect(await current.store.events(FINDING_ID)).toHaveLength(1);
      expect(await current.store.outcomeFor("k-stale")).toBeUndefined();
    });

    it("req-007 a commit at version 1 appends the second event in order", async () => {
      await current.store.commit(candidateCommit("k-create"));
      const second = transitionCommit(1, "Candidate", "Triaging", "k-second");

      const result = await current.store.commit(second);

      expect(result).toEqual({ kind: "ok" });
      expect(await current.store.get(FINDING_ID)).toEqual(second.finding);
      const events = await current.store.events(FINDING_ID);
      expect(events.map((event) => event.sequence)).toEqual([1, 2]);
      expect(events[1]).toEqual(second.event);
    });

    it("req-007 a finding returned to the caller can be mutated without changing stored data", async () => {
      const commit = candidateCommit("k-create");
      await current.store.commit(commit);

      const returned = (await current.store.get(FINDING_ID)) as { state: FindingState; version: number };
      returned.state = "Blocked";
      returned.version = 99;

      expect(await current.store.get(FINDING_ID)).toEqual(commit.finding);
    });

    it("req-007 model metadata on an event round-trips", async () => {
      const model: ModelMetadata = { modelId: "model-x", promptVersion: "prompt-v1" };
      const commit = candidateCommit("k-model", model);
      await current.store.commit(commit);

      const [event] = await current.store.events(FINDING_ID);

      expect(event?.model).toEqual(model);
    });

    it("req-007 an event without model has no model key", async () => {
      await current.store.commit(candidateCommit("k-plain"));

      const [event] = await current.store.events(FINDING_ID);

      expect(event).toBeDefined();
      expect(Object.hasOwn(event as object, "model")).toBe(false);
    });
  });
}

export function leaseStoreContract(
  name: string,
  makeStore: () => Promise<Made<LeaseStore>>,
): void {
  describe(`req-007 ${name} lease store contract`, () => {
    let current: Made<LeaseStore>;

    const lease = (holder: string, token: string): Lease => ({
      findingId: FINDING_ID,
      holder,
      token,
      acquiredAt: T0,
      expiresAt: "2026-01-01T00:01:00.000Z",
    });

    beforeEach(async () => {
      current = await makeStore();
    });

    afterEach(async () => {
      await current.close?.();
    });

    it("req-007 put with null expected token on an empty store returns ok", async () => {
      const result = await current.store.put(lease("worker-a", "token-a"), null);

      expect(result).toEqual({ kind: "ok" });
      expect(await current.store.get(FINDING_ID)).toEqual(lease("worker-a", "token-a"));
    });

    it("req-007 put with null expected token on an existing lease returns conflict", async () => {
      await current.store.put(lease("worker-a", "token-a"), null);

      const result = await current.store.put(lease("worker-b", "token-b"), null);

      expect(result).toEqual({ kind: "conflict" });
      expect(await current.store.get(FINDING_ID)).toEqual(lease("worker-a", "token-a"));
    });

    it("req-007 put with the matching token replaces the lease", async () => {
      await current.store.put(lease("worker-a", "token-a"), null);
      const renewed = { ...lease("worker-a", "token-a"), expiresAt: "2026-01-01T00:02:00.000Z" };

      const result = await current.store.put(renewed, "token-a");

      expect(result).toEqual({ kind: "ok" });
      expect(await current.store.get(FINDING_ID)).toEqual(renewed);
    });

    it("req-007 put with a wrong token returns conflict and keeps the lease", async () => {
      await current.store.put(lease("worker-a", "token-a"), null);

      const result = await current.store.put(lease("worker-b", "token-b"), "token-wrong");

      expect(result).toEqual({ kind: "conflict" });
      expect(await current.store.get(FINDING_ID)).toEqual(lease("worker-a", "token-a"));
    });

    it("req-007 remove with a wrong token returns false and keeps the lease", async () => {
      await current.store.put(lease("worker-a", "token-a"), null);

      expect(await current.store.remove(FINDING_ID, "token-wrong")).toBe(false);
      expect(await current.store.get(FINDING_ID)).toEqual(lease("worker-a", "token-a"));
    });

    it("req-007 remove with the right token returns true and clears the lease", async () => {
      await current.store.put(lease("worker-a", "token-a"), null);

      expect(await current.store.remove(FINDING_ID, "token-a")).toBe(true);
      expect(await current.store.get(FINDING_ID)).toBeUndefined();
    });

    it("req-007 get returns an equal copy of the lease", async () => {
      await current.store.put(lease("worker-a", "token-a"), null);

      const first = await current.store.get(FINDING_ID);

      expect(first).toEqual(lease("worker-a", "token-a"));
      expect(first).not.toBe(await current.store.get(FINDING_ID));
    });
  });
}

const SELECTED_AT_EARLY = "2027-01-01T00:00:00.000Z";
const SELECTED_AT_LATE = "2027-01-01T01:00:00.000Z";

function rationaleFor(skippedForReview: readonly string[] = []): SelectionRationale {
  return {
    score: 42,
    priorityPoints: 30,
    stalenessHours: 12,
    neverRun: false,
    combinations: 5,
    skippedForReview,
  };
}

function selectionFor(
  id: string,
  entryId: string,
  viewport: CoverageSelection["viewport"],
  browser: CoverageSelection["browser"],
  selectedAt: string,
  skippedForReview: readonly string[] = [],
): CoverageSelection {
  return {
    id,
    entryId,
    viewport,
    browser,
    catalogueVersion: 1,
    rationale: rationaleFor(skippedForReview),
    correlationId: `corr-${id}`,
    selectedAt,
  };
}

export function coverageSelectionStoreContract(
  name: string,
  makeStore: () => Promise<Made<CoverageSelectionStore>>,
): void {
  describe(`req-010 ${name} coverage selection store contract`, () => {
    let current: Made<CoverageSelectionStore>;

    beforeEach(async () => {
      current = await makeStore();
    });

    afterEach(async () => {
      await current.close?.();
    });

    it("req-010 latest on an empty store returns an empty list", async () => {
      expect(await current.store.latest()).toEqual([]);
    });

    it("req-010 record then latest returns an equal selection with its rationale", async () => {
      const selection = selectionFor("sel-1", "checkout-guest", "desktop", "chromium", SELECTED_AT_EARLY, [
        "legacy-login",
        "old-cart",
      ]);

      await current.store.record(selection);

      expect(await current.store.latest()).toEqual([selection]);
      const [stored] = await current.store.latest();
      expect(stored?.rationale).toEqual(selection.rationale);
      expect(stored?.rationale.skippedForReview).toEqual(["legacy-login", "old-cart"]);
    });

    it("req-010 latest keeps only the newer of two selections of one combination, even when recorded newer-first", async () => {
      const newer = selectionFor("sel-new", "checkout-guest", "desktop", "chromium", SELECTED_AT_LATE);
      const older = selectionFor("sel-old", "checkout-guest", "desktop", "chromium", SELECTED_AT_EARLY);

      await current.store.record(newer);
      await current.store.record(older);

      expect(await current.store.latest()).toEqual([newer]);
    });

    it("req-010 latest returns both selections when they are different combinations", async () => {
      const first = selectionFor("sel-1", "checkout-guest", "desktop", "chromium", SELECTED_AT_EARLY);
      const second = selectionFor("sel-2", "checkout-guest", "desktop", "webkit", SELECTED_AT_LATE);

      await current.store.record(first);
      await current.store.record(second);

      const latest = await current.store.latest();
      expect(latest).toHaveLength(2);
      expect(latest).toEqual(expect.arrayContaining([first, second]));
    });

    it("req-010 a selection returned to the caller can be mutated without changing stored data", async () => {
      const selection = selectionFor("sel-1", "search-results", "mobile", "chromium", SELECTED_AT_EARLY, [
        "legacy-login",
      ]);
      await current.store.record(selection);

      const returned = (await current.store.latest()) as unknown as Array<{ viewport: string; rationale: { skippedForReview: string[] } }>;
      returned[0]!.viewport = "tablet";
      returned[0]!.rationale.skippedForReview.push("mutated");

      expect(await current.store.latest()).toEqual([selection]);
    });
  });
}

const sha256Hex = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

// req-012: every EvidenceStore must hold content-addressed bytes and refuse malformed digests.
export function evidenceStoreContract(name: string, makeStore: () => Promise<Made<EvidenceStore>>): void {
  describe(`req-012 ${name} evidence store contract`, () => {
    let current: Made<EvidenceStore>;

    beforeEach(async () => {
      current = await makeStore();
    });

    afterEach(async () => {
      await current.close?.();
    });

    it("req-012 put returns the lowercase hex SHA-256 digest and the byte count", async () => {
      const bytes = Uint8Array.from([1, 2, 3, 4, 5]);

      const result = await current.store.put(bytes, "image/png");

      expect(result).toEqual({ sha256: sha256Hex(bytes), bytes: 5 });
      expect(result.sha256).toMatch(/^[0-9a-f]{64}$/);
    });

    it("req-012 the same bytes put twice give the same digest, and get returns equal bytes", async () => {
      const bytes = Uint8Array.from([9, 8, 7, 6]);
      const first = await current.store.put(bytes, "image/png");

      const second = await current.store.put(Uint8Array.from(bytes), "image/png");

      expect(second.sha256).toBe(first.sha256);
      const stored = await current.store.get(first.sha256);
      expect(stored).toBeDefined();
      expect(Array.from(stored ?? [])).toEqual(Array.from(bytes));
    });

    it("req-012 get of an absent valid digest gives undefined", async () => {
      const absent = sha256Hex(Uint8Array.from([42]));

      await expect(current.store.get(absent)).resolves.toBeUndefined();
    });

    const malformedDigests: Array<[string, string]> = [
      ["a path traversal", "../etc/passwd"],
      ["an uppercase digest", sha256Hex(Uint8Array.from([1])).toUpperCase()],
      ["a 63-character digest", sha256Hex(Uint8Array.from([1])).slice(0, 63)],
    ];

    it.each(malformedDigests)("req-012 get rejects %s with invalid-digest", async (_label, digest) => {
      await expect(current.store.get(digest)).rejects.toThrow("invalid-digest");
    });

    it("req-012 mutating the input array after put does not change the stored bytes", async () => {
      const bytes = Uint8Array.from([1, 2, 3]);
      const { sha256 } = await current.store.put(bytes, "image/png");

      bytes[0] = 255;

      const stored = await current.store.get(sha256);
      expect(Array.from(stored ?? [])).toEqual([1, 2, 3]);
    });
  });
}

const OBSERVATION_FIRST = "2027-02-01T10:00:00.000Z";
const OBSERVATION_SECOND = "2027-02-01T11:00:00.000Z";
const OBSERVATION_BEFORE = "2027-01-31T09:00:00.000Z";

function observationFor(id: string, startedAt: string, correlationId = "corr-1"): Observation {
  return {
    id,
    selectionId: `sel-${id}`,
    entryId: "checkout-guest",
    viewport: "desktop",
    browser: "chromium",
    catalogueVersion: 1,
    startUrl: "https://shop.example.com/checkout",
    outcome: "completed",
    startedAt,
    finishedAt: new Date(Date.parse(startedAt) + 4321).toISOString(),
    environment: {
      browserName: "chromium",
      browserVersion: "126.0.6478.61",
      viewport: { width: 1440, height: 900 },
      locale: "en-US",
    },
    evidence: {
      console: [{ level: "error", text: "Failed to load resource", truncated: false }],
      pageErrors: [{ message: "TypeError: cart is undefined", truncated: true }],
      failedRequests: [{ method: "GET", url: "https://shop.example.com/cart", status: 500, truncated: false }],
      blockedRequests: [{ method: "GET", url: "https://ads.example.net/pixel", truncated: false }],
    },
    artefacts: [{ kind: "screenshot", sha256: "a".repeat(64), bytes: 10, mediaType: "image/png" }],
    redactions: 2,
    dropped: { console: 1, pageErrors: 0, failedRequests: 0, blockedRequests: 0, screenshots: 0 },
    correlationId,
  };
}

// req-012: every ObservationStore must round-trip observations and list the newest first.
export function observationStoreContract(name: string, makeStore: () => Promise<Made<ObservationStore>>): void {
  describe(`req-012 ${name} observation store contract`, () => {
    let current: Made<ObservationStore>;

    beforeEach(async () => {
      current = await makeStore();
    });

    afterEach(async () => {
      await current.close?.();
    });

    it("req-012 record then get returns a deep-equal observation", async () => {
      const observation = observationFor("obs-1", OBSERVATION_FIRST);

      await current.store.record(observation);

      await expect(current.store.get("obs-1")).resolves.toEqual(observation);
    });

    it("req-012 an observation with empty evidence lists and no artefacts round-trips", async () => {
      const bare: Observation = {
        ...observationFor("obs-bare", OBSERVATION_FIRST),
        evidence: { console: [], pageErrors: [], failedRequests: [], blockedRequests: [] },
        artefacts: [],
        redactions: 0,
        dropped: { console: 50, pageErrors: 3, failedRequests: 0, blockedRequests: 0, screenshots: 1 },
      };

      await current.store.record(bare);

      await expect(current.store.get("obs-bare")).resolves.toEqual(bare);
    });

    it("req-012 get of an unknown id gives undefined", async () => {
      await expect(current.store.get("obs-missing")).resolves.toBeUndefined();
    });

    it("req-012 recording a duplicate id rejects", async () => {
      await current.store.record(observationFor("obs-1", OBSERVATION_FIRST));

      await expect(current.store.record(observationFor("obs-1", OBSERVATION_SECOND))).rejects.toThrow();
    });

    it("req-012 recent lists newest startedAt first, ties by id descending, and respects the limit", async () => {
      await current.store.record(observationFor("obs-d", OBSERVATION_BEFORE));
      await current.store.record(observationFor("obs-b", OBSERVATION_SECOND));
      await current.store.record(observationFor("obs-a", OBSERVATION_FIRST));
      await current.store.record(observationFor("obs-c", OBSERVATION_SECOND));

      const all = await current.store.recent(10);
      expect(all.map((observation) => observation.id)).toEqual(["obs-c", "obs-b", "obs-a", "obs-d"]);
      const two = await current.store.recent(2);
      expect(two.map((observation) => observation.id)).toEqual(["obs-c", "obs-b"]);
    });

    it("req-012 recent(0) gives an empty list", async () => {
      await current.store.record(observationFor("obs-1", OBSERVATION_FIRST));

      await expect(current.store.recent(0)).resolves.toEqual([]);
    });
  });
}

const SIGNAL_RECORDED_AT = "2026-01-01T00:00:00.000Z";

function signalFor(findingId: string, message = "status 500"): FindingSignal {
  return {
    findingId,
    observationId: "obs-1",
    entryId: "checkout-guest",
    viewport: "desktop",
    browser: "chromium",
    category: "server-error",
    message,
    url: "https://shop.example/api/cart",
    recordedAt: SIGNAL_RECORDED_AT,
  };
}

export function findingSignalStoreContract(name: string, makeStore: () => Promise<Made<FindingSignalStore>>): void {
  describe(`req-016 ${name} finding signal store contract`, () => {
    let current: Made<FindingSignalStore>;

    beforeEach(async () => {
      current = await makeStore();
    });

    afterEach(async () => {
      await current.close?.();
    });

    it("req-016 record then get returns a deep-equal signal", async () => {
      const signal = signalFor("finding-1");

      await current.store.record(signal);

      await expect(current.store.get("finding-1")).resolves.toEqual(signal);
    });

    it("req-016 get of an unknown finding gives undefined", async () => {
      await expect(current.store.get("finding-missing")).resolves.toBeUndefined();
    });

    it("req-016 recording a second signal for one finding rejects", async () => {
      await current.store.record(signalFor("finding-1"));

      await expect(current.store.record(signalFor("finding-1", "status 503"))).rejects.toThrow();
    });

    it("req-016 the stored signal is not changed by a later mutation of the recorded object", async () => {
      const signal = signalFor("finding-1");
      await current.store.record(signal);

      (signal as { message: string }).message = "mutated after record";

      const stored = await current.store.get("finding-1");
      expect(stored?.message).toBe("status 500");
    });
  });
}

function triageDecisionFor(findingId: string, id: string, at: string): TriageDecision {
  return {
    id,
    findingId,
    primaryFindingId: findingId,
    observationId: `obs-${findingId}`,
    dedupKey: "key-1",
    decision: "deferred",
    reason: "below-threshold",
    policyVersion: "triage-policy/v1",
    severity: "high",
    confidence: "low",
    reproducibility: "once",
    customerImpact: null,
    owner: null,
    sightings: 1,
    actorId: "triage-worker",
    correlationId: "corr-1",
    decidedAt: at,
  };
}

export function triageStoreContract(name: string, makeStore: () => Promise<Made<TriageStore>>): void {
  describe(`req-017 ${name} triage store contract`, () => {
    let current: Made<TriageStore>;

    beforeEach(async () => {
      current = await makeStore();
    });

    afterEach(async () => {
      await current.close?.();
    });

    it("req-017 the first register of a key sets the primary with one sighting", async () => {
      await expect(current.store.register("key-1", "f-1", "o-1", T0)).resolves.toEqual({
        primaryFindingId: "f-1",
        sightings: 1,
      });
    });

    it("req-017 a second finding under the same key keeps the primary and counts two sightings", async () => {
      await current.store.register("key-1", "f-1", "o-1", T0);

      await expect(current.store.register("key-1", "f-2", "o-2", T1)).resolves.toEqual({
        primaryFindingId: "f-1",
        sightings: 2,
      });
    });

    it("req-017 a repeated observation does not add a sighting", async () => {
      await current.store.register("key-1", "f-1", "o-1", T0);

      await expect(current.store.register("key-1", "f-1", "o-1", T1)).resolves.toEqual({
        primaryFindingId: "f-1",
        sightings: 1,
      });
    });

    it("req-017 distinct keys are independent", async () => {
      await current.store.register("key-1", "f-1", "o-1", T0);

      await expect(current.store.register("key-2", "f-2", "o-2", T0)).resolves.toEqual({
        primaryFindingId: "f-2",
        sightings: 1,
      });
    });

    it("req-017 record then decisions returns the decisions in record order", async () => {
      const first = triageDecisionFor("f-1", "d-1", T0);
      const second = { ...triageDecisionFor("f-1", "d-2", T1), decision: "promoted" as const, reason: "repeat-threshold-met" };
      await current.store.record(first);
      await current.store.record(second);

      await expect(current.store.decisions("f-1")).resolves.toEqual([first, second]);
    });

    it("req-017 decisions of an unknown finding is empty", async () => {
      await expect(current.store.decisions("f-missing")).resolves.toEqual([]);
    });

    it("req-017 ten concurrent registers of one key return one primary and distinct sightings 1 to 10", async () => {
      const results = await Promise.all(
        Array.from({ length: 10 }, (_, i) => current.store.register("key-1", `f-${i}`, `o-${i}`, T0)),
      );

      expect(new Set(results.map((r) => r.primaryFindingId)).size).toBe(1);
      expect(results.map((r) => r.sightings).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    });
  });
}

function modelCallFor(id: string, correlationId: string, startedAt: string, overrides: Partial<ModelCall> = {}): ModelCall {
  return {
    id,
    promptId: "fix-proposal",
    promptVersion: "1.0.0",
    provider: "scripted",
    modelId: "test-model",
    actorId: "worker-fixer",
    role: "fixer",
    correlationId,
    startedAt,
    latencyMs: 1000,
    inputDigest: "a".repeat(64),
    redactions: 1,
    inputTokens: 1234,
    outputTokens: 567,
    estimatedCostUsd: 0.016276,
    outcome: "accepted",
    reason: null,
    failureCategory: null,
    output: { summary: "fix the cart", confidence: 0.5, refused: false, files: ["a.ts", "b.ts"] },
    ...overrides,
  };
}

export function modelCallStoreContract(name: string, makeStore: () => Promise<Made<ModelCallStore>>): void {
  describe(`req-020 ${name} model call store contract`, () => {
    let current: Made<ModelCallStore>;

    beforeEach(async () => {
      current = await makeStore();
    });

    afterEach(async () => {
      await current.close?.();
    });

    it("req-020 record then get returns every field, with output as an object", async () => {
      const call = modelCallFor("call-1", "corr-1", T0);
      await current.store.record(call);

      await expect(current.store.get("call-1")).resolves.toEqual(call);
    });

    it("req-020 record then get returns a failed call with a null output and its category", async () => {
      const call = modelCallFor("call-2", "corr-1", T0, {
        outcome: "failed",
        reason: null,
        failureCategory: "rate-limited",
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        output: null,
      });
      await current.store.record(call);

      await expect(current.store.get("call-2")).resolves.toEqual(call);
    });

    it("req-020 get of an unknown id is undefined", async () => {
      await expect(current.store.get("call-missing")).resolves.toBeUndefined();
    });

    it("req-020 a second record with the same id rejects and keeps the first", async () => {
      const first = modelCallFor("call-1", "corr-1", T0);
      await current.store.record(first);

      await expect(current.store.record(modelCallFor("call-1", "corr-2", T1))).rejects.toThrow();
      await expect(current.store.get("call-1")).resolves.toEqual(first);
    });

    it("req-020 forCorrelation returns only that correlation id in startedAt order with ties by id", async () => {
      const late = modelCallFor("call-a", "corr-1", T1);
      const tieB = modelCallFor("call-c", "corr-1", T0);
      const tieA = modelCallFor("call-b", "corr-1", T0);
      const other = modelCallFor("call-d", "corr-2", T0);
      for (const call of [late, tieB, other, tieA]) await current.store.record(call);

      await expect(current.store.forCorrelation("corr-1")).resolves.toEqual([tieA, tieB, late]);
      await expect(current.store.forCorrelation("corr-none")).resolves.toEqual([]);
    });

    it("req-020 estimatedCostUsd 0.016276 reads back exactly as a number", async () => {
      await current.store.record(modelCallFor("call-1", "corr-1", T0, { estimatedCostUsd: 0.016276 }));

      const read = await current.store.get("call-1");
      expect(typeof read?.estimatedCostUsd).toBe("number");
      expect(read?.estimatedCostUsd).toBe(0.016276);
    });
  });
}

const controlEventFor = (id: string, overrides: Partial<WorkerControlEvent> = {}): WorkerControlEvent => ({
  id,
  workerId: "worker-1",
  command: "pause",
  from: "running",
  to: "paused",
  actorId: "operator-1",
  role: "human",
  reason: "maintenance",
  correlationId: "corr-1",
  occurredAt: T0,
  ...overrides,
});

const checkpointFor = (id: string, overrides: Partial<Checkpoint> = {}): Checkpoint => ({
  id,
  workerId: "worker-1",
  step: {
    kind: "triage",
    command: {
      findingId: FINDING_ID,
      catalogue: { version: 1, entries: [] },
      actorId: "worker-triage",
      correlationId: "corr-1",
    },
  },
  replayOf: null,
  correlationId: "corr-1",
  startedAt: T0,
  finishedAt: null,
  status: "started",
  outcomeKind: null,
  errorType: null,
  ...overrides,
});

const CUTOFF = "2026-03-01T00:00:00.000Z";
const BEFORE_CUTOFF = "2026-02-28T23:59:59.999Z";
const AFTER_CUTOFF = "2026-03-01T00:00:00.001Z";

// Starts a checkpoint and, unless finishedAt is null, finishes it with the given status.
async function addCheckpoint(
  store: WorkerStore,
  id: string,
  finishedAt: string | null,
  { status = "finished", replayOf = null }: { status?: "finished" | "failed"; replayOf?: string | null } = {},
): Promise<void> {
  await store.startCheckpoint(checkpointFor(id, { replayOf }));
  if (finishedAt === null) return;
  const failed = status === "failed";
  await store.finishCheckpoint(id, {
    status,
    finishedAt,
    outcomeKind: failed ? null : "triaged",
    errorType: failed ? "TypeError" : null,
  });
}

const remaining = async (store: WorkerStore): Promise<string[]> =>
  (await store.checkpoints("worker-1", 100)).map((checkpoint) => checkpoint.id).sort();

export function workerStoreContract(name: string, makeStore: () => Promise<WorkerStore>): void {
  describe(`req-027 ${name} worker store contract`, () => {
    let store: WorkerStore;

    beforeEach(async () => {
      store = await makeStore();
    });

    it("req-027 getControl of an unknown worker is undefined", async () => {
      await expect(store.getControl("worker-missing")).resolves.toBeUndefined();
    });

    it("req-027 applyControl creates version 1 and then moves to version 2", async () => {
      await expect(store.applyControl(controlEventFor("event-1"), 0)).resolves.toEqual({ kind: "ok" });
      await expect(store.getControl("worker-1")).resolves.toEqual({
        workerId: "worker-1",
        state: "paused",
        version: 1,
        updatedAt: T0,
      });

      const resume = controlEventFor("event-2", { command: "resume", from: "paused", to: "running", occurredAt: T1 });
      await expect(store.applyControl(resume, 1)).resolves.toEqual({ kind: "ok" });
      await expect(store.getControl("worker-1")).resolves.toEqual({
        workerId: "worker-1",
        state: "running",
        version: 2,
        updatedAt: T1,
      });
    });

    it("req-027 applyControl at a stale version gives conflict and writes nothing", async () => {
      const first = controlEventFor("event-1");
      await store.applyControl(first, 0);
      const control = await store.getControl("worker-1");

      for (const stale of [0, 2]) {
        const event = controlEventFor("event-2", { command: "drain", from: "paused", to: "draining" });
        await expect(store.applyControl(event, stale)).resolves.toEqual({ kind: "conflict" });
      }

      await expect(store.getControl("worker-1")).resolves.toEqual(control);
      await expect(store.controlEvents("worker-1")).resolves.toEqual([first]);
    });

    it("req-027 controlEvents returns every field, oldest first, for that worker only", async () => {
      const first = controlEventFor("event-b");
      const second = controlEventFor("event-a", { command: "resume", from: "paused", to: "running" });
      await store.applyControl(first, 0);
      await store.applyControl(controlEventFor("event-c", { workerId: "worker-2" }), 0);
      await store.applyControl(second, 1);

      await expect(store.controlEvents("worker-1")).resolves.toEqual([first, second]);
    });

    it("req-027 startCheckpoint then getCheckpoint returns every field", async () => {
      const checkpoint = checkpointFor("checkpoint-1");
      await store.startCheckpoint(checkpoint);
      const replayed = checkpointFor("checkpoint-2", { replayOf: "checkpoint-1" });
      await store.startCheckpoint(replayed);

      await expect(store.getCheckpoint("checkpoint-1")).resolves.toEqual(checkpoint);
      await expect(store.getCheckpoint("checkpoint-2")).resolves.toEqual(replayed);
    });

    it("req-027 getCheckpoint of an unknown id is undefined", async () => {
      await expect(store.getCheckpoint("checkpoint-missing")).resolves.toBeUndefined();
    });

    it.each([
      { status: "finished", finishedAt: T1, outcomeKind: "triaged", errorType: null },
      { status: "failed", finishedAt: T1, outcomeKind: null, errorType: "TypeError" },
    ] as const)("req-027 finishCheckpoint stores a $status result", async (result) => {
      await store.startCheckpoint(checkpointFor("checkpoint-1"));
      await store.finishCheckpoint("checkpoint-1", result);

      await expect(store.getCheckpoint("checkpoint-1")).resolves.toEqual(checkpointFor("checkpoint-1", result));
    });

    it("req-027 checkpoints gives newest first, honours the limit, and filters by worker", async () => {
      const [first, second, third] = ["checkpoint-b", "checkpoint-c", "checkpoint-a"].map((id) => checkpointFor(id));
      for (const checkpoint of [first!, second!, checkpointFor("other", { workerId: "worker-2" }), third!]) {
        await store.startCheckpoint(checkpoint);
      }

      await expect(store.checkpoints("worker-1", 10)).resolves.toEqual([third, second, first]);
      await expect(store.checkpoints("worker-1", 2)).resolves.toEqual([third, second]);
      await expect(store.checkpoints("worker-none", 10)).resolves.toEqual([]);
    });

    it("req-031 pruneCheckpoints removes old finished and failed rows only and returns the count", async () => {
      await addCheckpoint(store, "old-finished", BEFORE_CUTOFF);
      await addCheckpoint(store, "old-failed", BEFORE_CUTOFF, { status: "failed" });
      await addCheckpoint(store, "new-finished", AFTER_CUTOFF);
      await addCheckpoint(store, "new-failed", AFTER_CUTOFF, { status: "failed" });
      await addCheckpoint(store, "started", null);

      await expect(store.pruneCheckpoints(CUTOFF)).resolves.toBe(2);
      await expect(remaining(store)).resolves.toEqual(["new-failed", "new-finished", "started"]);
    });

    it("req-031 pruneCheckpoints keeps every control event", async () => {
      const first = controlEventFor("event-1");
      const second = controlEventFor("event-2", { command: "resume", from: "paused", to: "running" });
      await store.applyControl(first, 0);
      await store.applyControl(second, 1);
      await addCheckpoint(store, "old-finished", BEFORE_CUTOFF);

      await expect(store.pruneCheckpoints(CUTOFF)).resolves.toBe(1);
      await expect(store.controlEvents("worker-1")).resolves.toEqual([first, second]);
    });

    it("req-031 pruneCheckpoints keeps the whole replay chain that a new checkpoint names", async () => {
      await addCheckpoint(store, "a", BEFORE_CUTOFF);
      await addCheckpoint(store, "b", BEFORE_CUTOFF, { replayOf: "a" });
      await addCheckpoint(store, "c", AFTER_CUTOFF, { replayOf: "b" });

      await expect(store.pruneCheckpoints(CUTOFF)).resolves.toBe(0);
      await expect(remaining(store)).resolves.toEqual(["a", "b", "c"]);
    });

    it("req-031 pruneCheckpoints removes a whole replay chain that no kept checkpoint names", async () => {
      await addCheckpoint(store, "a", BEFORE_CUTOFF);
      await addCheckpoint(store, "b", BEFORE_CUTOFF, { replayOf: "a" });

      await expect(store.pruneCheckpoints(CUTOFF)).resolves.toBe(2);
      await expect(remaining(store)).resolves.toEqual([]);
    });

    it("req-031 pruneCheckpoints keeps a checkpoint that finished exactly at the cutoff", async () => {
      await addCheckpoint(store, "at-cutoff", CUTOFF);

      await expect(store.pruneCheckpoints(CUTOFF)).resolves.toBe(0);
      await expect(remaining(store)).resolves.toEqual(["at-cutoff"]);
    });

    it("req-031 pruneCheckpoints of an empty store returns 0", async () => {
      await expect(store.pruneCheckpoints(CUTOFF)).resolves.toBe(0);
    });
  });
}
