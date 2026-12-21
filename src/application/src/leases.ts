import { decideLease } from "@ravintio/domain";
import type {
  AcquireLeaseCommand,
  Dependencies,
  LeaseOutcome,
  ReleaseLeaseCommand,
  ReleaseOutcome,
} from "./ports.ts";

export async function acquireLease(
  deps: Dependencies,
  command: AcquireLeaseCommand,
): Promise<LeaseOutcome> {
  const finding = await deps.store.get(command.findingId);
  if (finding === undefined) {
    return Object.freeze({ kind: "not-found", findingId: command.findingId });
  }

  const existing = await deps.leases.get(command.findingId);
  const decision = decideLease(existing, {
    findingId: command.findingId,
    holder: command.holder,
    ttlSeconds: command.ttlSeconds,
    now: deps.clock.now(),
    token: deps.ids.next(),
  });

  if (decision.kind === "held") {
    return Object.freeze({
      kind: "held",
      holder: decision.holder,
      expiresAt: decision.expiresAt,
    });
  }
  if (decision.kind === "rejected") {
    return Object.freeze({ kind: "rejected", reason: decision.reason });
  }

  const put = await deps.leases.put(decision.lease, existing?.token ?? null);
  if (put.kind === "conflict") {
    return Object.freeze({ kind: "conflict" });
  }
  return Object.freeze({ kind: "acquired", lease: decision.lease });
}

export async function releaseLease(
  deps: Dependencies,
  command: ReleaseLeaseCommand,
): Promise<ReleaseOutcome> {
  const removed = await deps.leases.remove(command.findingId, command.token);
  const outcome: ReleaseOutcome = removed ? { kind: "released" } : { kind: "not-holder" };
  return Object.freeze(outcome);
}
