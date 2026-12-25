// REGRESSION-CANDIDATE: covers checkpoint pruning, its refusals and its signals, tagged for human review
import { describe, expect, it } from "vitest";
import { COUNTER_NAMES, SPAN_NAMES, pruneCheckpoints } from "../src/index.ts";
import type { PruneCheckpointsCommand } from "../src/index.ts";
import { FIXED_TIME, fakeDependencies } from "@ravintio/test-support";

type Deps = ReturnType<typeof fakeDependencies>;

// The FixedClock returns FIXED_TIME on its first call, which is the call that sets the cutoff.
const DAY_MS = 86_400_000;
const daysBefore = (days: number): string => new Date(Date.parse(FIXED_TIME) - days * DAY_MS).toISOString();
const CUTOFF = daysBefore(30);
const OLD = daysBefore(31);
const NEW = daysBefore(29);

const command = (overrides: Partial<PruneCheckpointsCommand> = {}): PruneCheckpointsCommand => ({
  olderThanDays: 30,
  actorId: "operator-1",
  role: "human",
  correlationId: "corr-1",
  ...overrides,
});

async function addCheckpoint(deps: Deps, id: string, finishedAt: string | null, status: "finished" | "failed" = "finished") {
  await deps.workers.startCheckpoint({
    id,
    workerId: "worker-1",
    step: {
      kind: "triage",
      command: { findingId: "finding-1", catalogue: { version: 1, entries: [] }, actorId: "worker-triage", correlationId: "corr-1" },
    },
    replayOf: null,
    correlationId: "corr-1",
    startedAt: OLD,
    finishedAt: null,
    status: "started",
    outcomeKind: null,
    errorType: null,
  });
  if (finishedAt === null) return;
  await deps.workers.finishCheckpoint(id, {
    status,
    finishedAt,
    outcomeKind: status === "finished" ? "triaged" : null,
    errorType: status === "failed" ? "TypeError" : null,
  });
}

async function seed(deps: Deps): Promise<void> {
  await addCheckpoint(deps, "old-finished", OLD);
  await addCheckpoint(deps, "old-failed", OLD, "failed");
  await addCheckpoint(deps, "new-finished", NEW);
  await addCheckpoint(deps, "new-failed", NEW, "failed");
  await addCheckpoint(deps, "old-started", null);
}

const ALL = ["new-failed", "new-finished", "old-failed", "old-finished", "old-started"];

const remaining = async (deps: Deps): Promise<string[]> =>
  (await deps.workers.checkpoints("worker-1", 100)).map((checkpoint) => checkpoint.id).sort();

describe("req-031-checkpoint-retention: AC-1 old finished and failed checkpoints go", () => {
  it("prunes old finished and failed checkpoints, counts them and keeps both control events", async () => {
    const deps = fakeDependencies();
    await seed(deps);
    const event = {
      id: "event-1",
      workerId: "worker-1",
      command: "pause",
      from: "running",
      to: "paused",
      actorId: "operator-1",
      role: "human",
      reason: "maintenance",
      correlationId: "corr-1",
      occurredAt: OLD,
    } as const;
    const resume = { ...event, id: "event-2", command: "resume", from: "paused", to: "running" } as const;
    await deps.workers.applyControl(event, 0);
    await deps.workers.applyControl(resume, 1);

    await expect(pruneCheckpoints(deps, command())).resolves.toEqual({ kind: "pruned", removed: 2, before: CUTOFF });
    await expect(remaining(deps)).resolves.toEqual(["new-failed", "new-finished", "old-started"]);
    await expect(deps.workers.controlEvents("worker-1")).resolves.toEqual([event, resume]);
  });

  it("emits a worker.prune span and counts the removed checkpoints", async () => {
    const deps = fakeDependencies();
    await seed(deps);
    await pruneCheckpoints(deps, command());

    const spans = deps.telemetry.spans.filter((span) => span.name === "worker.prune");
    expect(spans).toHaveLength(1);
    expect({ ...spans[0]!.attributes, ...spans[0]!.set }).toMatchObject({ "correlation.id": "corr-1" });
    const counts = deps.telemetry.counts.filter((count) => count.name === "ravintio.worker.checkpoints.pruned");
    expect(counts.map((count) => count.value)).toEqual([2]);
  });

  it("declares the span name and the counter name", () => {
    expect(SPAN_NAMES).toContain("worker.prune");
    expect(COUNTER_NAMES).toContain("ravintio.worker.checkpoints.pruned");
  });
});

describe("req-031-checkpoint-retention: AC-3 refusals", () => {
  it("denies a triage role with one denied-checkpoint-prune event and removes nothing", async () => {
    const deps = fakeDependencies();
    await seed(deps);

    await expect(pruneCheckpoints(deps, command({ actorId: "worker-triage", role: "triage" }))).resolves.toEqual({
      kind: "denied",
    });
    expect(deps.security.events).toEqual([
      {
        kind: "denied-checkpoint-prune",
        occurredAt: FIXED_TIME,
        actorId: "worker-triage",
        role: "triage",
        reason: "role",
        correlationId: "corr-1",
      },
    ]);
    await expect(remaining(deps)).resolves.toEqual(ALL);
  });

  it.each([0, 1.5, 3651, Number.NaN])("refuses olderThanDays %s and removes nothing", async (olderThanDays) => {
    const deps = fakeDependencies();
    await seed(deps);

    await expect(pruneCheckpoints(deps, command({ olderThanDays }))).resolves.toEqual({
      kind: "invalid-command",
      detail: "olderThanDays must be a whole number from 1 to 3650",
    });
    await expect(remaining(deps)).resolves.toEqual(ALL);
  });

  it.each([1, 3650])("accepts olderThanDays %s", async (olderThanDays) => {
    const deps = fakeDependencies();

    await expect(pruneCheckpoints(deps, command({ olderThanDays }))).resolves.toEqual({
      kind: "pruned",
      removed: 0,
      before: daysBefore(olderThanDays),
    });
  });

  it.each(["actorId", "correlationId"] as const)("refuses a blank %s and removes nothing", async (field) => {
    const deps = fakeDependencies();
    await seed(deps);

    await expect(pruneCheckpoints(deps, command({ [field]: "  " }))).resolves.toEqual({
      kind: "invalid-command",
      detail: `${field} must not be blank`,
    });
    await expect(remaining(deps)).resolves.toEqual(ALL);
  });

  it("checks blank fields before days and role", async () => {
    const deps = fakeDependencies();

    await expect(pruneCheckpoints(deps, command({ actorId: "", olderThanDays: 0, role: "triage" }))).resolves.toEqual({
      kind: "invalid-command",
      detail: "actorId must not be blank",
    });
    expect(deps.security.events).toEqual([]);
  });

  it("checks days before role", async () => {
    const deps = fakeDependencies();

    await expect(pruneCheckpoints(deps, command({ olderThanDays: 0, role: "triage" }))).resolves.toEqual({
      kind: "invalid-command",
      detail: "olderThanDays must be a whole number from 1 to 3650",
    });
    expect(deps.security.events).toEqual([]);
  });
});
