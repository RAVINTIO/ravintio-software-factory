// req-038: shared pruneBefore cases for every SecurityEventStore.
import { beforeEach, describe, expect, it } from "vitest";
import type { SecurityEvent, SecurityEventStore } from "@ravintio/application";

const CUTOFF = "2026-01-01T00:00:00.000Z";

const prune = (id: string, occurredAt: string): SecurityEvent => ({
  kind: "denied-checkpoint-prune",
  occurredAt,
  actorId: `actor-${id}`,
  role: "fixer",
  reason: "role",
  correlationId: `corr-${id}`,
});

// Inserted out of time order, so the kept order can only come from insertion.
const OLDEST = prune("oldest", "2025-12-01T00:00:00.000Z");
const NEWER = prune("newer", "2026-01-02T00:00:00.000Z");
const JUST_BEFORE = prune("just-before", "2025-12-31T23:59:59.999Z");
const AT_CUTOFF = prune("at-cutoff", CUTOFF);
const NEWEST = prune("newest", "2026-02-01T00:00:00.000Z");

const DENIED_SECURITY_PRUNE = {
  kind: "denied-security-prune",
  occurredAt: "2026-01-03T00:00:00.000Z",
  actorId: "operator-2",
  role: "human",
  reason: "unregistered-operator",
  correlationId: "corr-prune",
} as unknown as SecurityEvent;

export function securityEventRetentionContract(name: string, makeStore: () => Promise<SecurityEventStore>): void {
  describe(`req-038 ${name} security event retention contract`, () => {
    let store: SecurityEventStore;
    // REQ-037 and REQ-038 widen the sink; the cast keeps this file free of the old shape.
    type Retaining = { pruneBefore(before: string): Promise<number> };
    const retaining = (): Retaining => store as unknown as Retaining;

    beforeEach(async () => {
      store = await makeStore();
    });

    const recordAll = async (events: readonly SecurityEvent[]): Promise<void> => {
      for (const event of events) {
        const subject = event.kind === "blocked-request" ? `entry:${event.entryId}` : `actor:${event.actorId}`;
        await (store.record as (event: SecurityEvent, subject: string) => Promise<void>)(event, subject);
      }
    };

    it("req-038 pruneBefore returns the count removed and removes only events strictly before", async () => {
      await recordAll([OLDEST, NEWER, JUST_BEFORE, AT_CUTOFF, NEWEST]);

      await expect(retaining().pruneBefore(CUTOFF)).resolves.toBe(2);
      await expect(store.recent(10)).resolves.toStrictEqual([NEWEST, AT_CUTOFF, NEWER]);
    });

    it("req-038 a second pruneBefore with the same cutoff removes nothing", async () => {
      await recordAll([OLDEST, NEWER]);
      await retaining().pruneBefore(CUTOFF);

      await expect(retaining().pruneBefore(CUTOFF)).resolves.toBe(0);
      await expect(store.recent(10)).resolves.toStrictEqual([NEWER]);
    });

    it("req-038 pruneBefore on an empty store returns 0", async () => {
      await expect(retaining().pruneBefore(CUTOFF)).resolves.toBe(0);
      await expect(store.recent(10)).resolves.toEqual([]);
    });

    it("req-038 a denied-security-prune event round-trips through record and recent", async () => {
      await recordAll([NEWER, DENIED_SECURITY_PRUNE]);

      await expect(store.recent(10)).resolves.toStrictEqual([DENIED_SECURITY_PRUNE, NEWER]);
    });
  });
}
