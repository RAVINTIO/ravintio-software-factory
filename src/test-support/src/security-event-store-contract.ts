// req-032: shared cases for every SecurityEventStore.
import { beforeEach, describe, expect, it } from "vitest";
import type { SecurityEvent, SecurityEventStore } from "@ravintio/application";
import { securityEventSubject } from "@ravintio/application";

// The last event is older than the others, so the order can only come from insertion.
const EVENTS: readonly SecurityEvent[] = [
  {
    kind: "denied-worker-control",
    occurredAt: "2026-01-01T00:00:01.000Z",
    actorId: "triage-worker",
    role: "triage",
    workerId: "worker-1",
    action: "pause",
    reason: "role",
    correlationId: "corr-1",
  },
  {
    kind: "denied-transition",
    occurredAt: "2026-01-01T00:00:02.000Z",
    actorId: "discovery-worker",
    role: "discovery",
    findingId: "finding-1",
    requestedState: "Resolved",
    correlationId: "corr-2",
    reason: "role-not-authorised",
  },
  {
    kind: "blocked-request",
    occurredAt: "2026-01-01T00:00:03.000Z",
    entryId: "entry-1",
    selectionId: "selection-1",
    method: "GET",
    url: "https://cdn.other.example/x.js?token=[REDACTED]",
    correlationId: "corr-3",
  },
  {
    kind: "denied-model-call",
    occurredAt: "2026-01-01T00:00:04.000Z",
    actorId: "fixer-worker",
    role: "fixer",
    promptId: "triage-v1",
    correlationId: "corr-4",
  },
  {
    kind: "denied-checkpoint-prune",
    occurredAt: "2026-01-01T00:00:00.000Z",
    actorId: "fixer-worker",
    role: "fixer",
    reason: "unregistered-operator",
    correlationId: "corr-5",
  },
];

export function securityEventStoreContract(name: string, makeStore: () => Promise<SecurityEventStore>): void {
  describe(`req-032 ${name} security event store contract`, () => {
    let store: SecurityEventStore;

    beforeEach(async () => {
      store = await makeStore();
    });

    const recordAll = async (events: readonly SecurityEvent[]): Promise<void> => {
      for (const event of events) await store.record(event, securityEventSubject(event));
    };

    it("req-032 AC-1 each of the five kinds round-trips newest first", async () => {
      await recordAll(EVENTS);

      await expect(store.recent(10)).resolves.toStrictEqual([...EVENTS].reverse());
    });

    it("req-032 AC-2 recent(2) gives the newest two", async () => {
      await recordAll(EVENTS.slice(0, 3));

      await expect(store.recent(2)).resolves.toStrictEqual([EVENTS[2], EVENTS[1]]);
    });

    it("req-032 AC-2 a limit below 1 gives no events", async () => {
      await recordAll(EVENTS.slice(0, 3));

      await expect(store.recent(0)).resolves.toEqual([]);
      await expect(store.recent(-1)).resolves.toEqual([]);
    });

    it("req-032 an empty store gives no events", async () => {
      await expect(store.recent(10)).resolves.toEqual([]);
    });
  });
}
