import { describe, expect, it } from "vitest";
import {
  acquireLease,
  recordCandidate,
  releaseLease,
  type LeaseStore,
  type LeasePutResult,
} from "@ravintio/application";
import { FIXED_TIME, InMemoryLeaseStore, fakeDependencies } from "@ravintio/test-support";
import type { Lease } from "@ravintio/domain";

const FINDING_ID = "finding-1";
const T0_MS = Date.parse(FIXED_TIME);

const iso = (offsetSeconds: number): string => new Date(T0_MS + offsetSeconds * 1000).toISOString();

// Builds dependencies whose clock is moved by calling at(seconds) relative to FIXED_TIME.
function harness() {
  let current = FIXED_TIME;
  const deps = { ...fakeDependencies(), clock: { now: () => current } };
  return {
    deps,
    at: (offsetSeconds: number): void => {
      current = iso(offsetSeconds);
    },
  };
}

// Seeds a Candidate finding so that acquireLease can find it.
async function seedFinding(deps: ReturnType<typeof fakeDependencies>): Promise<void> {
  const created = await recordCandidate(deps, {
    idempotencyKey: "k-create",
    actorId: "worker-discovery",
    role: "discovery",
    correlationId: "corr-1",
    reason: "defect claim found",
    evidenceRefs: ["ev-1"],
  });
  expect(created.kind).toBe("committed");
}

// Wraps a real store: get and remove delegate, put records its arguments and always conflicts.
function conflictingLeaseStore(
  real: LeaseStore,
  puts: Array<{ lease: Lease; expectedToken: string | null }>,
): LeaseStore {
  return {
    get: (findingId) => real.get(findingId),
    put: async (lease, expectedToken): Promise<LeasePutResult> => {
      puts.push({ lease, expectedToken });
      return { kind: "conflict" };
    },
    remove: (findingId, token) => real.remove(findingId, token),
  };
}

describe("req-006-lease-use-cases: AC-1 acquire and renew", () => {
  it("returns acquired for the first acquire by holder A with expiry 60 seconds after the clock", async () => {
    const { deps } = harness();
    await seedFinding(deps);

    const outcome = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });

    expect(outcome.kind).toBe("acquired");
    if (outcome.kind !== "acquired") throw new Error("expected acquired");
    expect(outcome.lease).toMatchObject({ findingId: FINDING_ID, holder: "worker-a", expiresAt: iso(60) });
  });

  it("returns acquired with the same token and a later expiry when holder A acquires again", async () => {
    const { deps, at } = harness();
    await seedFinding(deps);
    const first = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });
    at(10);

    const second = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });

    if (first.kind !== "acquired" || second.kind !== "acquired") throw new Error("expected acquired twice");
    expect(second.kind).toBe("acquired");
    expect(second.lease.token).toBe(first.lease.token);
    expect(Date.parse(second.lease.expiresAt)).toBeGreaterThan(Date.parse(first.lease.expiresAt));
    expect(second.lease.expiresAt).toBe(iso(70));
  });

  it("stores exactly the lease that the acquire returned", async () => {
    const { deps } = harness();
    await seedFinding(deps);

    const outcome = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });

    if (outcome.kind !== "acquired") throw new Error("expected acquired");
    await expect(deps.leases.get(FINDING_ID)).resolves.toEqual(outcome.lease);
  });
});

describe("req-006-lease-use-cases: AC-2 another holder waits until expiry", () => {
  it("returns held with holder A and A's expiry while B acquires before the expiry", async () => {
    const { deps, at } = harness();
    await seedFinding(deps);
    await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });
    at(30);

    const outcome = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-b", ttlSeconds: 60 });

    expect(outcome).toEqual({ kind: "held", holder: "worker-a", expiresAt: iso(60) });
  });

  it("returns acquired with a new token for B once A's lease has expired", async () => {
    const { deps, at } = harness();
    await seedFinding(deps);
    const first = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });
    at(30);
    await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-b", ttlSeconds: 60 });
    at(61);

    const outcome = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-b", ttlSeconds: 60 });

    if (first.kind !== "acquired") throw new Error("expected acquired for A");
    expect(outcome.kind).toBe("acquired");
    if (outcome.kind !== "acquired") throw new Error("expected acquired for B");
    expect(outcome.lease.holder).toBe("worker-b");
    expect(outcome.lease.token).not.toBe(first.lease.token);
  });
});

describe("req-006-lease-use-cases: AC-3 release needs the token", () => {
  it("returns not-holder and keeps the stored lease when a wrong token is released", async () => {
    const { deps } = harness();
    await seedFinding(deps);
    const acquired = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });
    if (acquired.kind !== "acquired") throw new Error("expected acquired");

    const outcome = await releaseLease(deps, { findingId: FINDING_ID, token: "wrong-token" });

    expect(outcome).toEqual({ kind: "not-holder" });
    await expect(deps.leases.get(FINDING_ID)).resolves.toEqual(acquired.lease);
  });

  it("returns released and removes the lease when the right token is released", async () => {
    const { deps } = harness();
    await seedFinding(deps);
    const acquired = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });
    if (acquired.kind !== "acquired") throw new Error("expected acquired");

    const outcome = await releaseLease(deps, { findingId: FINDING_ID, token: acquired.lease.token });

    expect(outcome).toEqual({ kind: "released" });
    await expect(deps.leases.get(FINDING_ID)).resolves.toBeUndefined();
  });
});

describe("req-006-lease-use-cases: unknown finding and rejected commands", () => {
  it("returns not-found with the finding id and writes no lease when the finding does not exist", async () => {
    const { deps } = harness();

    const outcome = await acquireLease(deps, { findingId: "finding-404", holder: "worker-a", ttlSeconds: 60 });

    expect(outcome).toEqual({ kind: "not-found", findingId: "finding-404" });
    await expect(deps.leases.get("finding-404")).resolves.toBeUndefined();
  });

  it("passes a missing-holder rejection through and writes no lease", async () => {
    const { deps } = harness();
    await seedFinding(deps);

    const outcome = await acquireLease(deps, { findingId: FINDING_ID, holder: "   ", ttlSeconds: 60 });

    expect(outcome).toEqual({ kind: "rejected", reason: "missing-holder" });
    await expect(deps.leases.get(FINDING_ID)).resolves.toBeUndefined();
  });

  it("passes an invalid-ttl rejection through for a ttl of 0 and for a ttl above one hour", async () => {
    const { deps } = harness();
    await seedFinding(deps);

    const zero = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 0 });
    const tooLong = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 3601 });

    expect(zero).toEqual({ kind: "rejected", reason: "invalid-ttl" });
    expect(tooLong).toEqual({ kind: "rejected", reason: "invalid-ttl" });
    await expect(deps.leases.get(FINDING_ID)).resolves.toBeUndefined();
  });
});

describe("req-006-lease-use-cases: conflict path guards the write with the token read before", () => {
  it("passes expectedToken null to put for a fresh grant and returns conflict when put loses", async () => {
    const { deps } = harness();
    await seedFinding(deps);
    const puts: Array<{ lease: Lease; expectedToken: string | null }> = [];
    const guarded = { ...deps, leases: conflictingLeaseStore(deps.leases, puts) };

    const outcome = await acquireLease(guarded, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });

    expect(outcome).toEqual({ kind: "conflict" });
    expect(puts).toHaveLength(1);
    expect(puts[0]!.expectedToken).toBeNull();
    expect(puts[0]!.lease).toMatchObject({ findingId: FINDING_ID, holder: "worker-a" });
  });

  it("passes the old token to put when holder A renews and the put loses", async () => {
    const { deps, at } = harness();
    await seedFinding(deps);
    const first = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });
    at(10);
    const puts: Array<{ lease: Lease; expectedToken: string | null }> = [];
    const guarded = { ...deps, leases: conflictingLeaseStore(deps.leases, puts) };

    const outcome = await acquireLease(guarded, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });

    if (first.kind !== "acquired") throw new Error("expected acquired");
    expect(outcome).toEqual({ kind: "conflict" });
    expect(puts).toHaveLength(1);
    expect(puts[0]!.expectedToken).toBe(first.lease.token);
  });

  it("passes the expired holder's token to put when B takes over and the put loses", async () => {
    const { deps, at } = harness();
    await seedFinding(deps);
    const first = await acquireLease(deps, { findingId: FINDING_ID, holder: "worker-a", ttlSeconds: 60 });
    at(61);
    const puts: Array<{ lease: Lease; expectedToken: string | null }> = [];
    const guarded = { ...deps, leases: conflictingLeaseStore(deps.leases, puts) };

    const outcome = await acquireLease(guarded, { findingId: FINDING_ID, holder: "worker-b", ttlSeconds: 60 });

    if (first.kind !== "acquired") throw new Error("expected acquired");
    expect(outcome).toEqual({ kind: "conflict" });
    expect(puts).toHaveLength(1);
    expect(puts[0]!.expectedToken).toBe(first.lease.token);
  });
});

describe("req-006-lease-use-cases: InMemoryLeaseStore rules", () => {
  const leaseFor = (holder: string, token: string): Lease => ({
    findingId: FINDING_ID,
    holder,
    token,
    acquiredAt: FIXED_TIME,
    expiresAt: iso(60),
  });

  it("accepts put with expectedToken null when no lease row exists", async () => {
    const store = new InMemoryLeaseStore();

    await expect(store.put(leaseFor("worker-a", "tok-1"), null)).resolves.toEqual({ kind: "ok" });
  });

  it("returns conflict for put with expectedToken null when a lease row already exists", async () => {
    const store = new InMemoryLeaseStore();
    await store.put(leaseFor("worker-a", "tok-1"), null);

    await expect(store.put(leaseFor("worker-b", "tok-2"), null)).resolves.toEqual({ kind: "conflict" });
    await expect(store.get(FINDING_ID)).resolves.toEqual(leaseFor("worker-a", "tok-1"));
  });

  it("returns conflict for put with a token that does not match the stored token, and keeps the stored lease", async () => {
    const store = new InMemoryLeaseStore();
    await store.put(leaseFor("worker-a", "tok-1"), null);

    await expect(store.put(leaseFor("worker-a", "tok-3"), "wrong-token")).resolves.toEqual({ kind: "conflict" });
    await expect(store.get(FINDING_ID)).resolves.toEqual(leaseFor("worker-a", "tok-1"));
  });

  it("returns false for remove with a token that does not match, and keeps the lease", async () => {
    const store = new InMemoryLeaseStore();
    await store.put(leaseFor("worker-a", "tok-1"), null);

    await expect(store.remove(FINDING_ID, "wrong-token")).resolves.toBe(false);
    await expect(store.get(FINDING_ID)).resolves.toEqual(leaseFor("worker-a", "tok-1"));
  });

  it("returns copies, so mutating a value from get does not change the stored lease", async () => {
    const store = new InMemoryLeaseStore();
    await store.put(leaseFor("worker-a", "tok-1"), null);

    const read = await store.get(FINDING_ID);
    (read as { holder: string }).holder = "mutated";

    await expect(store.get(FINDING_ID)).resolves.toEqual(leaseFor("worker-a", "tok-1"));
  });
});
