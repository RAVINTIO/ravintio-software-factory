import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type {
  CommitInput,
  CoverageSelection,
  CoverageSelectionStore,
  FindingStore,
  LeaseStore,
  Outcome,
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
