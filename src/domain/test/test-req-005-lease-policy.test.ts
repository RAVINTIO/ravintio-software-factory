// REGRESSION-CANDIDATE: covers the pure lease rule for grant, renewal, hold, expiry boundary, ttl bounds and frozen grants, tagged for human review
import { describe, expect, it } from "vitest";
import { MAX_LEASE_SECONDS, decideLease, isLeaseLive, type Lease } from "../src/index.ts";

const NOW = "2026-02-01T09:00:00.000Z";
const EARLIER = "2026-02-01T08:00:00.000Z";
const FINDING = "finding-1";

const plusSeconds = (iso: string, seconds: number): string =>
  new Date(Date.parse(iso) + seconds * 1000).toISOString();

const BLANKS = ["", " ", "\t\n"] as const;
const BAD_TTLS = [0, MAX_LEASE_SECONDS + 1, 1.5, Number.NaN, -1] as const;

const liveLease = (overrides: Partial<Lease> = {}): Lease => ({
  findingId: FINDING,
  holder: "holder-a",
  token: "token-a",
  acquiredAt: EARLIER,
  expiresAt: plusSeconds(NOW, 60),
  ...overrides,
});

const request = (overrides: Partial<Parameters<typeof decideLease>[1]> = {}) => ({
  findingId: FINDING,
  holder: "holder-b",
  ttlSeconds: 300,
  now: NOW,
  token: "token-b",
  ...overrides,
});

describe("req-005-lease-policy: lease rule", () => {
  describe("AC-1: free and expired leases go to the requester", () => {
    it("MAX_LEASE_SECONDS is 3600", () => {
      expect(MAX_LEASE_SECONDS).toBe(3600);
    });

    it("grants a lease when there is no existing lease", () => {
      const decision = decideLease(undefined, request({ ttlSeconds: 300 }));

      expect(decision).toEqual({
        kind: "granted",
        lease: {
          findingId: FINDING,
          holder: "holder-b",
          token: "token-b",
          acquiredAt: NOW,
          expiresAt: plusSeconds(NOW, 300),
        },
      });
    });

    it("grants a lease whose expiry is strictly before now", () => {
      const expired = liveLease({ expiresAt: plusSeconds(NOW, -1) });
      const decision = decideLease(expired, request({ ttlSeconds: 120 }));

      expect(decision).toEqual({
        kind: "granted",
        lease: {
          findingId: FINDING,
          holder: "holder-b",
          token: "token-b",
          acquiredAt: NOW,
          expiresAt: plusSeconds(NOW, 120),
        },
      });
    });

    it("treats a lease whose expiry equals now as expired and grants it", () => {
      const boundary = liveLease({ expiresAt: NOW });
      const decision = decideLease(boundary, request({ ttlSeconds: 90 }));

      expect(decision.kind).toBe("granted");
      if (decision.kind !== "granted") return;
      expect(decision.lease.holder).toBe("holder-b");
      expect(decision.lease.token).toBe("token-b");
      expect(decision.lease.acquiredAt).toBe(NOW);
      expect(decision.lease.expiresAt).toBe(plusSeconds(NOW, 90));
    });

    it("grants a granted lease as a frozen object", () => {
      const decision = decideLease(undefined, request());

      expect(decision.kind).toBe("granted");
      if (decision.kind !== "granted") return;
      expect(Object.isFrozen(decision.lease)).toBe(true);
    });

    it.each([1, MAX_LEASE_SECONDS])("accepts the ttl boundary of %i seconds", (ttlSeconds) => {
      const decision = decideLease(undefined, request({ ttlSeconds }));

      expect(decision.kind).toBe("granted");
      if (decision.kind !== "granted") return;
      expect(decision.lease.expiresAt).toBe(plusSeconds(NOW, ttlSeconds));
    });
  });

  describe("AC-2: a live lease stays with its holder", () => {
    it("renews a live lease for the same holder, keeping token and acquiredAt", () => {
      const existing = liveLease({ holder: "holder-a", token: "token-a", acquiredAt: EARLIER });
      const decision = decideLease(
        existing,
        request({ holder: "holder-a", token: "token-new", ttlSeconds: 600 }),
      );

      expect(decision).toEqual({
        kind: "granted",
        lease: {
          findingId: FINDING,
          holder: "holder-a",
          token: "token-a",
          acquiredAt: EARLIER,
          expiresAt: plusSeconds(NOW, 600),
        },
      });
    });

    it("renews to a later expiry when the renewal ttl exceeds the remaining lifetime", () => {
      const existing = liveLease({ holder: "holder-a", expiresAt: plusSeconds(NOW, 30) });
      const decision = decideLease(existing, request({ holder: "holder-a", ttlSeconds: 900 }));

      expect(decision.kind).toBe("granted");
      if (decision.kind !== "granted") return;
      expect(decision.lease.expiresAt).toBe(plusSeconds(NOW, 900));
    });

    it("returns held to a different holder with the live holder and its expiry", () => {
      const existing = liveLease({ holder: "holder-a", expiresAt: plusSeconds(NOW, 60) });
      const decision = decideLease(existing, request({ holder: "holder-b" }));

      expect(decision).toEqual({
        kind: "held",
        holder: "holder-a",
        expiresAt: plusSeconds(NOW, 60),
      });
    });

    it("keeps a lease held one millisecond before its expiry", () => {
      const existing = liveLease({ holder: "holder-a", expiresAt: plusSeconds(NOW, 0.001) });
      const decision = decideLease(existing, request({ holder: "holder-b" }));

      expect(decision).toEqual({
        kind: "held",
        holder: "holder-a",
        expiresAt: plusSeconds(NOW, 0.001),
      });
    });

    it("returns a frozen lease on renewal", () => {
      const decision = decideLease(liveLease({ holder: "holder-a" }), request({ holder: "holder-a" }));

      expect(decision.kind).toBe("granted");
      if (decision.kind !== "granted") return;
      expect(Object.isFrozen(decision.lease)).toBe(true);
    });
  });

  describe("AC-3: invalid requests fail with a named reason", () => {
    it.each(BLANKS)("rejects a blank holder %j with missing-holder", (holder) => {
      expect(decideLease(undefined, request({ holder }))).toEqual({
        kind: "rejected",
        reason: "missing-holder",
      });
    });

    it.each(BLANKS)("rejects a blank holder %j with missing-holder over a live lease", (holder) => {
      expect(decideLease(liveLease(), request({ holder }))).toEqual({
        kind: "rejected",
        reason: "missing-holder",
      });
    });

    it.each(BAD_TTLS)("rejects ttl %s with invalid-ttl", (ttlSeconds) => {
      expect(decideLease(undefined, request({ ttlSeconds }))).toEqual({
        kind: "rejected",
        reason: "invalid-ttl",
      });
    });

    it.each(BAD_TTLS)("rejects ttl %s with invalid-ttl over a live lease", (ttlSeconds) => {
      expect(decideLease(liveLease(), request({ ttlSeconds }))).toEqual({
        kind: "rejected",
        reason: "invalid-ttl",
      });
    });

    it("checks the holder before the ttl", () => {
      expect(decideLease(undefined, request({ holder: " ", ttlSeconds: 0 }))).toEqual({
        kind: "rejected",
        reason: "missing-holder",
      });
    });

    it("does not mutate the existing lease or the request", () => {
      const existing = liveLease({ holder: "holder-a" });
      const req = request({ holder: "holder-a" });
      const existingBefore = structuredClone(existing);
      const requestBefore = structuredClone(req);

      decideLease(existing, req);

      expect(existing).toEqual(existingBefore);
      expect(req).toEqual(requestBefore);
    });
  });

  describe("isLeaseLive: live while expiresAt is strictly later than now", () => {
    it("is true when expiresAt is later than now", () => {
      expect(isLeaseLive(liveLease({ expiresAt: plusSeconds(NOW, 1) }), NOW)).toBe(true);
    });

    it("is false when expiresAt equals now", () => {
      expect(isLeaseLive(liveLease({ expiresAt: NOW }), NOW)).toBe(false);
    });

    it("is false when expiresAt is before now", () => {
      expect(isLeaseLive(liveLease({ expiresAt: plusSeconds(NOW, -1) }), NOW)).toBe(false);
    });
  });
});
