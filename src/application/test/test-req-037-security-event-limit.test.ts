// REGRESSION-CANDIDATE: covers recordSecurityEvent storing at most 100 events per subject in 60 minutes and counting suppressed events, tagged for human review
import { describe, expect, it } from "vitest";
import { COUNTER_NAMES, SECURITY_EVENT_LIMIT, securityEventSubject } from "@ravintio/application";
import type { SecurityEvent } from "@ravintio/application";
import { FIXED_TIME, fakeDependencies } from "@ravintio/test-support";
// recordSecurityEvent is internal, so it is imported from its module.
import { recordSecurityEvent } from "../src/telemetry.ts";

// The clock stays at FIXED_TIME, so the event window starts exactly 60 minutes before it.
const NOW = FIXED_TIME;
const WINDOW_START = "2025-12-31T23:00:00.000Z";
const JUST_BEFORE_WINDOW = "2025-12-31T22:59:59.999Z";
const INSIDE = "2025-12-31T23:30:00.000Z";
const OLDER = "2025-12-31T12:00:00.000Z";

function depsAtNow() {
  return { ...fakeDependencies(), clock: { now: () => NOW } };
}

function modelCallEvent(actorId: string, occurredAt: string, correlationId = "corr-seed"): SecurityEvent {
  return { kind: "denied-model-call", occurredAt, actorId, role: "fixer", promptId: "triage-v1", correlationId };
}

async function seed(
  deps: ReturnType<typeof depsAtNow>,
  actorId: string,
  occurredAt: string,
  count: number,
): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await deps.security.record(modelCallEvent(actorId, occurredAt), `actor:${actorId}`);
  }
}

const countsNamed = (deps: ReturnType<typeof depsAtNow>, name: string) =>
  deps.telemetry.counts.filter((count) => count.name === name);

describe("req-037-security-event-limit: recordSecurityEvent", () => {
  it("req-037 SECURITY_EVENT_LIMIT is 100 events per subject in 60 minutes and frozen", () => {
    expect(SECURITY_EVENT_LIMIT).toStrictEqual({ maxPerSubject: 100, windowMinutes: 60 });
    expect(Object.isFrozen(SECURITY_EVENT_LIMIT)).toBe(true);
  });

  it("req-037 COUNTER_NAMES contains ravintio.security.suppressed_events", () => {
    expect(COUNTER_NAMES).toContain("ravintio.security.suppressed_events");
  });

  it("req-037 AC-1 with 99 events in the window and 500 older, the new event lands and countSince gives 100", async () => {
    const deps = depsAtNow();
    await seed(deps, "operator-1", INSIDE, 99);
    await seed(deps, "operator-1", OLDER, 500);
    const event = modelCallEvent("operator-1", NOW, "corr-new");

    await recordSecurityEvent(deps, event);

    await expect(deps.security.recent(1)).resolves.toStrictEqual([event]);
    await expect(deps.security.countSince("actor:operator-1", WINDOW_START)).resolves.toBe(100);
    expect(countsNamed(deps, "ravintio.security.events")).toStrictEqual([
      { name: "ravintio.security.events", value: 1, attributes: { "security.kind": "denied-model-call" } },
    ]);
    expect(countsNamed(deps, "ravintio.security.suppressed_events")).toEqual([]);
  });

  it("req-037 AC-2 at 100 events the event lands nowhere and counts as suppressed, another subject still lands", async () => {
    const deps = depsAtNow();
    await seed(deps, "operator-1", INSIDE, 100);
    const suppressed = modelCallEvent("operator-1", NOW, "corr-suppressed");
    const other = modelCallEvent("operator-2", NOW, "corr-other");

    await recordSecurityEvent(deps, suppressed);

    await expect(deps.security.countSince("actor:operator-1", WINDOW_START)).resolves.toBe(100);
    const afterSuppressed = await deps.security.recent(1000);
    expect(afterSuppressed.some((stored) => stored.correlationId === "corr-suppressed")).toBe(false);
    expect(countsNamed(deps, "ravintio.security.suppressed_events")).toStrictEqual([
      { name: "ravintio.security.suppressed_events", value: 1, attributes: { "security.kind": "denied-model-call" } },
    ]);
    expect(countsNamed(deps, "ravintio.security.events")).toEqual([]);

    await recordSecurityEvent(deps, other);

    await expect(deps.security.recent(1)).resolves.toStrictEqual([other]);
    await expect(deps.security.countSince("actor:operator-2", WINDOW_START)).resolves.toBe(1);
    expect(countsNamed(deps, "ravintio.security.events")).toHaveLength(1);
    expect(countsNamed(deps, "ravintio.security.suppressed_events")).toHaveLength(1);
  });

  it("req-037 an event exactly 60 minutes old counts toward the limit", async () => {
    const deps = depsAtNow();
    await seed(deps, "operator-1", INSIDE, 99);
    await seed(deps, "operator-1", WINDOW_START, 1);

    await recordSecurityEvent(deps, modelCallEvent("operator-1", NOW, "corr-new"));

    expect(countsNamed(deps, "ravintio.security.suppressed_events")).toHaveLength(1);
    expect(countsNamed(deps, "ravintio.security.events")).toEqual([]);
  });

  it("req-037 an event older than 60 minutes falls outside the limit", async () => {
    const deps = depsAtNow();
    await seed(deps, "operator-1", INSIDE, 99);
    await seed(deps, "operator-1", JUST_BEFORE_WINDOW, 1);
    const event = modelCallEvent("operator-1", NOW, "corr-new");

    await recordSecurityEvent(deps, event);

    await expect(deps.security.recent(1)).resolves.toStrictEqual([event]);
    expect(countsNamed(deps, "ravintio.security.suppressed_events")).toEqual([]);
  });

  it("req-037 a blocked-request event is stored with its URL redacted under its entry subject", async () => {
    const deps = depsAtNow();
    const event: SecurityEvent = {
      kind: "blocked-request",
      occurredAt: NOW,
      entryId: "entry-1",
      selectionId: "selection-1",
      method: "GET",
      url: "https://cdn.other.example/x.js?token=abc",
      correlationId: "corr-blocked",
    };

    await recordSecurityEvent(deps, event);

    const [stored] = await deps.security.recent(1);
    expect(stored).toStrictEqual({ ...event, url: "https://cdn.other.example/x.js?token=[REDACTED]" });
    await expect(deps.security.countSince("entry:entry-1", WINDOW_START)).resolves.toBe(1);
  });
});

describe("req-037-security-event-limit: securityEventSubject", () => {
  const cases: readonly [SecurityEvent, string][] = [
    [
      {
        kind: "denied-worker-control",
        occurredAt: NOW,
        actorId: "operator-1",
        role: "triage",
        workerId: "worker-1",
        action: "pause",
        reason: "role",
        correlationId: "corr-1",
      },
      "actor:operator-1",
    ],
    [
      {
        kind: "denied-transition",
        occurredAt: NOW,
        actorId: "operator-2",
        role: "discovery",
        findingId: "finding-1",
        requestedState: "Resolved",
        correlationId: "corr-2",
        reason: "role-not-authorised",
      },
      "actor:operator-2",
    ],
    [
      {
        kind: "blocked-request",
        occurredAt: NOW,
        entryId: "entry-1",
        selectionId: "selection-1",
        method: "GET",
        url: "https://cdn.other.example/x.js",
        correlationId: "corr-3",
      },
      "entry:entry-1",
    ],
    [modelCallEvent("operator-3", NOW, "corr-4"), "actor:operator-3"],
    [
      {
        kind: "denied-checkpoint-prune",
        occurredAt: NOW,
        actorId: "operator-4",
        role: "fixer",
        reason: "unregistered-operator",
        correlationId: "corr-5",
      },
      "actor:operator-4",
    ],
  ];

  it.each(cases)("req-037 AC-3 a $kind event gives its subject", (event, subject) => {
    expect(securityEventSubject(event)).toBe(subject);
  });
});
