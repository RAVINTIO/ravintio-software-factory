// req-037: shared cases for record(event, subject) and countSince(subject, since) on every SecurityEventStore.
import { beforeEach, describe, expect, it } from "vitest";
import type { SecurityEvent, SecurityEventStore } from "@ravintio/application";

const SINCE = "2026-01-01T00:00:00.000Z";

function event(actorId: string, occurredAt: string): SecurityEvent {
  return {
    kind: "denied-model-call",
    occurredAt,
    actorId,
    role: "fixer",
    promptId: "triage-v1",
    correlationId: "corr-1",
  };
}

export function securityEventLimitContract(name: string, makeStore: () => Promise<SecurityEventStore>): void {
  describe(`req-037 ${name} security event limit contract`, () => {
    let store: SecurityEventStore;

    beforeEach(async () => {
      store = await makeStore();
    });

    it("req-037 an empty store counts 0", async () => {
      await expect(store.countSince("actor:operator-1", SINCE)).resolves.toBe(0);
    });

    it("req-037 countSince counts only the given subject", async () => {
      await store.record(event("operator-1", "2026-01-01T00:10:00.000Z"), "actor:operator-1");
      await store.record(event("operator-1", "2026-01-01T00:20:00.000Z"), "actor:operator-1");
      await store.record(event("operator-2", "2026-01-01T00:10:00.000Z"), "actor:operator-2");
      await store.record(
        {
          kind: "blocked-request",
          occurredAt: "2026-01-01T00:10:00.000Z",
          entryId: "entry-1",
          selectionId: "selection-1",
          method: "GET",
          url: "https://cdn.other.example/x.js",
          correlationId: "corr-2",
        },
        "entry:entry-1",
      );

      await expect(store.countSince("actor:operator-1", SINCE)).resolves.toBe(2);
      await expect(store.countSince("actor:operator-2", SINCE)).resolves.toBe(1);
      await expect(store.countSince("entry:entry-1", SINCE)).resolves.toBe(1);
      await expect(store.countSince("actor:operator-3", SINCE)).resolves.toBe(0);
    });

    it("req-037 countSince counts an event at since and after it by occurredAt", async () => {
      await store.record(event("operator-1", SINCE), "actor:operator-1");
      await store.record(event("operator-1", "2026-01-01T00:00:00.001Z"), "actor:operator-1");
      await store.record(event("operator-1", "2026-01-01T05:00:00.000Z"), "actor:operator-1");

      await expect(store.countSince("actor:operator-1", SINCE)).resolves.toBe(3);
    });

    it("req-037 countSince excludes events before since", async () => {
      await store.record(event("operator-1", "2025-12-31T23:59:59.999Z"), "actor:operator-1");
      await store.record(event("operator-1", "2025-12-30T00:00:00.000Z"), "actor:operator-1");
      await store.record(event("operator-1", "2026-01-01T00:30:00.000Z"), "actor:operator-1");

      await expect(store.countSince("actor:operator-1", SINCE)).resolves.toBe(1);
    });

    it("req-037 record(event, subject) still stores the event for recent", async () => {
      const stored = event("operator-1", "2026-01-01T00:30:00.000Z");
      await store.record(stored, "actor:operator-1");

      await expect(store.recent(1)).resolves.toStrictEqual([stored]);
    });
  });
}
