export const MAX_LEASE_SECONDS = 3600;

export type Lease = {
  readonly findingId: string;
  readonly holder: string;
  readonly token: string;
  readonly acquiredAt: string;
  readonly expiresAt: string;
};

export type LeaseRequest = {
  readonly findingId: string;
  readonly holder: string;
  readonly ttlSeconds: number;
  readonly now: string;
  readonly token: string;
};

export type LeaseRejectionReason = "missing-holder" | "invalid-ttl";

export type LeaseDecision =
  | { readonly kind: "granted"; readonly lease: Lease }
  | { readonly kind: "held"; readonly holder: string; readonly expiresAt: string }
  | { readonly kind: "rejected"; readonly reason: LeaseRejectionReason };

const addSeconds = (iso: string, seconds: number): string =>
  new Date(Date.parse(iso) + seconds * 1000).toISOString();

export const isLeaseLive = (lease: Lease, now: string): boolean =>
  Date.parse(lease.expiresAt) > Date.parse(now);

export const decideLease = (existing: Lease | undefined, request: LeaseRequest): LeaseDecision => {
  if (request.holder.trim() === "") {
    return Object.freeze({ kind: "rejected", reason: "missing-holder" });
  }
  const ttl = request.ttlSeconds;
  if (!Number.isInteger(ttl) || ttl < 1 || ttl > MAX_LEASE_SECONDS) {
    return Object.freeze({ kind: "rejected", reason: "invalid-ttl" });
  }

  if (existing !== undefined && isLeaseLive(existing, request.now)) {
    if (existing.holder !== request.holder) {
      return Object.freeze({
        kind: "held",
        holder: existing.holder,
        expiresAt: existing.expiresAt,
      });
    }
    return Object.freeze({
      kind: "granted",
      lease: Object.freeze({
        findingId: existing.findingId,
        holder: existing.holder,
        token: existing.token,
        acquiredAt: existing.acquiredAt,
        expiresAt: addSeconds(request.now, ttl),
      }),
    });
  }

  return Object.freeze({
    kind: "granted",
    lease: Object.freeze({
      findingId: request.findingId,
      holder: request.holder,
      token: request.token,
      acquiredAt: request.now,
      expiresAt: addSeconds(request.now, ttl),
    }),
  });
};
