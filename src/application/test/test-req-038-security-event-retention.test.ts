// REGRESSION-CANDIDATE: covers security event pruning, its refusals and its signals, tagged for human review
import { describe, expect, it } from "vitest";
import * as application from "../src/index.ts";
import type { SecurityEvent } from "../src/index.ts";
import { FIXED_TIME, fakeDependencies } from "@ravintio/test-support";

type Deps = ReturnType<typeof fakeDependencies>;
type Command = {
  olderThanDays: number;
  actorId: string;
  role: "human" | "triage" | "discovery" | "fixer";
  reason: string;
  correlationId: string;
};
type Outcome =
  | { kind: "pruned"; removed: number; before: string }
  | { kind: "denied"; reason: string }
  | { kind: "invalid-command"; detail: string };

const api = application as unknown as Record<string, unknown>;
const pruneSecurityEvents = (deps: Deps, command: Command): Promise<Outcome> =>
  (api.pruneSecurityEvents as (deps: Deps, command: Command) => Promise<Outcome>)(deps, command);

// The FixedClock returns FIXED_TIME on its first call, which is the call that sets the cutoff.
const DAY_MS = 86_400_000;
const daysBefore = (days: number): string => new Date(Date.parse(FIXED_TIME) - days * DAY_MS).toISOString();
const CUTOFF = daysBefore(90);

const securityEvent = (id: string, occurredAt: string): SecurityEvent => ({
  kind: "denied-checkpoint-prune",
  occurredAt,
  actorId: `worker-${id}`,
  role: "fixer",
  reason: "role",
  correlationId: `corr-${id}`,
});
const OLD_EVENT = securityEvent("old", daysBefore(100));
const RECENT_EVENT = securityEvent("recent", daysBefore(10));
const AT_CUTOFF_EVENT = securityEvent("at-cutoff", CUTOFF);

const command = (overrides: Partial<Command> = {}): Command => ({
  olderThanDays: 90,
  actorId: "operator-1",
  role: "human",
  reason: "storage upkeep",
  correlationId: "corr-1",
  ...overrides,
});

async function seed(deps: Deps, events: readonly SecurityEvent[] = [OLD_EVENT, RECENT_EVENT]): Promise<void> {
  const record = deps.security.record.bind(deps.security) as (event: SecurityEvent, subject: string) => Promise<void>;
  for (const event of events) {
    await record(event, `actor:${(event as { actorId: string }).actorId}`);
  }
}

const stored = (deps: Deps): Promise<readonly SecurityEvent[]> => deps.security.recent(100);

describe("req-038-security-event-retention: AC-1 a listed operator prunes old events", () => {
  it("req-038 AC-1 removes the 100-day event, keeps the 10-day event and gives the exact cutoff", async () => {
    const deps = fakeDependencies();
    await seed(deps);

    await expect(pruneSecurityEvents(deps, command())).resolves.toEqual({ kind: "pruned", removed: 1, before: CUTOFF });
    await expect(stored(deps)).resolves.toEqual([RECENT_EVENT]);
  });

  it("req-038 AC-1 counts ravintio.security.events_pruned by the removed count", async () => {
    const deps = fakeDependencies();
    await seed(deps);
    await pruneSecurityEvents(deps, command());

    const counts = deps.telemetry.counts.filter((count) => String(count.name) === "ravintio.security.events_pruned");
    expect(counts.map((count) => count.value)).toEqual([1]);
  });

  it("req-038 an event exactly at the cutoff stays", async () => {
    const deps = fakeDependencies();
    await seed(deps, [OLD_EVENT, AT_CUTOFF_EVENT]);

    await expect(pruneSecurityEvents(deps, command())).resolves.toEqual({ kind: "pruned", removed: 1, before: CUTOFF });
    await expect(stored(deps)).resolves.toEqual([AT_CUTOFF_EVENT]);
  });

  it("req-038 accepts olderThanDays 3650", async () => {
    const deps = fakeDependencies();

    await expect(pruneSecurityEvents(deps, command({ olderThanDays: 3650 }))).resolves.toEqual({
      kind: "pruned",
      removed: 0,
      before: daysBefore(3650),
    });
  });

  it("req-038 runs in a security.prune span with the outcome attribute", async () => {
    const deps = fakeDependencies();
    await seed(deps);
    await pruneSecurityEvents(deps, command());

    const spans = deps.telemetry.spans.filter((span) => String(span.name) === "security.prune");
    expect(spans).toHaveLength(1);
    expect({ ...spans[0]!.attributes, ...spans[0]!.set }).toMatchObject({ outcome: "pruned" });
  });

  it("req-038 declares the span name, the counter name, the retention bounds and the new kind", () => {
    expect(application.SPAN_NAMES).toContain("security.prune");
    expect(application.COUNTER_NAMES).toContain("ravintio.security.events_pruned");
    expect(api.SECURITY_EVENT_RETENTION_DAYS).toStrictEqual({ min: 90, max: 3650 });
    expect(Object.isFrozen(api.SECURITY_EVENT_RETENTION_DAYS)).toBe(true);
    expect(application.SECURITY_EVENT_KINDS.at(-1)).toBe("denied-security-prune");
  });
});

describe("req-038-security-event-retention: AC-2 an age outside the bounds gets refused", () => {
  it.each([89, 0, 3651, 90.5, Number.NaN])("req-038 AC-2 refuses olderThanDays %s and removes nothing", async (olderThanDays) => {
    const deps = fakeDependencies();
    await seed(deps);

    await expect(pruneSecurityEvents(deps, command({ olderThanDays }))).resolves.toEqual({
      kind: "invalid-command",
      detail: "olderThanDays must be a whole number from 90 to 3650",
    });
    await expect(stored(deps)).resolves.toEqual([RECENT_EVENT, OLD_EVENT]);
  });

  it.each(["actorId", "correlationId"] as const)("req-038 refuses a blank %s and removes nothing", async (field) => {
    const deps = fakeDependencies();
    await seed(deps);

    await expect(pruneSecurityEvents(deps, command({ [field]: "  " }))).resolves.toEqual({
      kind: "invalid-command",
      detail: `${field} must not be blank`,
    });
    await expect(stored(deps)).resolves.toEqual([RECENT_EVENT, OLD_EVENT]);
  });
});

describe("req-038-security-event-retention: AC-3 an unlisted or non-human actor gets denied", () => {
  it.each([
    { actorId: "operator-2", role: "human", reason: "unregistered-operator" },
    { actorId: "operator-1", role: "triage", reason: "role" },
  ] as const)("req-038 AC-3 denies $actorId as $role with reason $reason", async ({ actorId, role, reason }) => {
    const deps = fakeDependencies();
    await seed(deps);

    await expect(pruneSecurityEvents(deps, command({ actorId, role }))).resolves.toEqual({ kind: "denied", reason });
    await expect(stored(deps)).resolves.toEqual([
      {
        kind: "denied-security-prune",
        occurredAt: FIXED_TIME,
        actorId,
        role,
        reason,
        correlationId: "corr-1",
      },
      RECENT_EVENT,
      OLD_EVENT,
    ]);
  });

  it("req-038 AC-3 a denial sets the denied outcome on the security.prune span", async () => {
    const deps = fakeDependencies();
    await pruneSecurityEvents(deps, command({ role: "triage" }));

    const spans = deps.telemetry.spans.filter((span) => String(span.name) === "security.prune");
    expect(spans).toHaveLength(1);
    expect({ ...spans[0]!.attributes, ...spans[0]!.set }).toMatchObject({ outcome: "denied" });
  });
});

describe("req-038-security-event-retention: signal attributes", () => {
  it("req-038 the span carries the role and correlation id, and the counter carries the correlation id", async () => {
    const deps = fakeDependencies();
    await seed(deps);

    await pruneSecurityEvents(deps, command({ correlationId: "corr-attr" }));

    const span = deps.telemetry.spans.find((s) => String(s.name) === "security.prune");
    expect(span?.attributes).toEqual({ "actor.role": "human", "correlation.id": "corr-attr" });
    const counted = deps.telemetry.counts.filter((c) => String(c.name) === "ravintio.security.events_pruned");
    expect(counted).toEqual([{ name: "ravintio.security.events_pruned", value: 1, attributes: { "correlation.id": "corr-attr" } }]);
  });
});
