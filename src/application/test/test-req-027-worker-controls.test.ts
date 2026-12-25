// REGRESSION-CANDIDATE: covers worker controls with an audit trail, the step gate with checkpoints, and checkpoint replay, tagged for human review
import { describe, expect, it, vi } from "vitest";
import { controlWorker, recordCandidate, replayCheckpoint, runWorkerStep } from "../src/index.ts";
import type { ControlWorkerCommand, ReplayCheckpointCommand, WorkerStep } from "../src/index.ts";
import { parseCatalogue, type Catalogue, type WorkerCommand } from "@ravintio/domain";
import { InMemoryWorkerStore, exampleCatalogueText, fakeDependencies } from "@ravintio/test-support";

type Deps = ReturnType<typeof fakeDependencies>;

const WORKER = "triage-worker";
const BLANKS = ["", "   "] as const;

function exampleCatalogue(): Catalogue {
  const parsed = parseCatalogue(JSON.parse(exampleCatalogueText()));
  if (parsed.kind !== "valid") throw new Error("catalogue must be valid");
  return parsed.catalogue;
}

function control(command: WorkerCommand, overrides: Partial<ControlWorkerCommand> = {}): ControlWorkerCommand {
  return {
    workerId: WORKER,
    command,
    actorId: "operator-1",
    role: "human",
    reason: "maintenance",
    correlationId: "corr-control",
    ...overrides,
  };
}

async function apply(deps: Deps, command: WorkerCommand): Promise<void> {
  const outcome = await controlWorker(deps, control(command));
  expect(outcome.kind).toBe("applied");
}

async function seedCandidate(deps: Deps): Promise<string> {
  const outcome = await recordCandidate(deps, {
    idempotencyKey: "candidate:obs-1:0",
    actorId: "discovery-worker",
    role: "discovery",
    correlationId: "corr-seed",
    reason: "page-error signal from observation obs-1",
    evidenceRefs: ["observation:obs-1"],
  });
  if (outcome.kind !== "committed") throw new Error("expected a committed candidate");
  const entry = exampleCatalogue().entries[0];
  if (entry === undefined) throw new Error("catalogue has no entry");
  await deps.signals.record({
    findingId: outcome.finding.id,
    observationId: "obs-1",
    entryId: entry.id,
    viewport: "desktop",
    browser: "chromium",
    category: "page-error",
    message: "TypeError: cannot read price of undefined",
    url: "https://shop.example/cart",
    recordedAt: "2026-01-01T00:00:00.000Z",
  });
  return outcome.finding.id;
}

function triageStep(findingId: string, actorId = "triage-worker"): WorkerStep {
  return {
    kind: "triage",
    command: { findingId, catalogue: exampleCatalogue(), actorId, correlationId: "corr-triage" },
  };
}

function fixStep(remoteUrl: string): WorkerStep {
  return {
    kind: "fix",
    command: {
      findingId: "finding-missing",
      actorId: "fixer-worker",
      correlationId: "corr-fix",
      catalogue: exampleCatalogue(),
      workspace: { remoteUrl, baseBranch: "main", checkCommand: ["pnpm", "test"], checkTimeoutMs: 60_000 },
      contextPaths: ["src/cart.ts"],
      model: { modelId: "test-model", pricing: { inputPerMillionUsd: 4, outputPerMillionUsd: 20 }, spendLimit: { limitUsd: 100, windowHours: 24 } },
      leaseTtlSeconds: 600,
      journeyTimeoutMs: 5_000,
    },
  };
}

function run(deps: Deps, step: WorkerStep, correlationId = "corr-step") {
  return runWorkerStep(deps, { workerId: WORKER, step, correlationId });
}

async function ran(deps: Deps, step: WorkerStep, correlationId = "corr-step") {
  const result = await run(deps, step, correlationId);
  if (result.kind !== "ran") throw new Error(`expected ran, got ${result.kind}`);
  return result;
}

function replay(deps: Deps, checkpointId: string, overrides: Partial<ReplayCheckpointCommand> = {}) {
  return replayCheckpoint(deps, {
    checkpointId,
    actorId: "operator-1",
    role: "human",
    correlationId: "corr-replay",
    ...overrides,
  });
}

describe("req-027-worker-controls-and-checkpoints: AC-1 human controls with an audit trail", () => {
  it("req-027 fakeDependencies exposes an in-memory worker store", () => {
    expect(fakeDependencies().workers).toBeInstanceOf(InMemoryWorkerStore);
  });

  it("req-027 pause, resume, drain, revoke each apply, the events list them in order, and a fifth is refused revoked", async () => {
    const deps = fakeDependencies();
    const commands = ["pause", "resume", "drain", "revoke"] as const;
    const applied = [];
    for (const command of commands) {
      const outcome = await controlWorker(deps, control(command));
      if (outcome.kind !== "applied") throw new Error(`expected applied, got ${outcome.kind}`);
      applied.push(outcome.event);
    }

    const events = await deps.workers.controlEvents(WORKER);
    expect(events).toEqual(applied);
    expect(events.map((e) => [e.command, e.from, e.to])).toEqual([
      ["pause", "running", "paused"],
      ["resume", "paused", "running"],
      ["drain", "running", "draining"],
      ["revoke", "draining", "revoked"],
    ]);
    expect(events[0]).toEqual({
      id: expect.any(String),
      workerId: WORKER,
      command: "pause",
      from: "running",
      to: "paused",
      actorId: "operator-1",
      role: "human",
      reason: "maintenance",
      correlationId: "corr-control",
      occurredAt: expect.stringMatching(/^2026-01-01T00:00:\d\d\.000Z$/),
    });
    expect(new Set(events.map((e) => e.id)).size).toBe(4);
    await expect(deps.workers.getControl(WORKER)).resolves.toMatchObject({ workerId: WORKER, state: "revoked", version: 4 });

    await expect(controlWorker(deps, control("resume"))).resolves.toEqual({ kind: "refused", reason: "revoked" });
    await expect(deps.workers.controlEvents(WORKER)).resolves.toHaveLength(4);
  });

  it.each([
    [[], "resume", "already-running"],
    [["pause"], "pause", "already-paused"],
    [["drain"], "drain", "already-draining"],
    [["drain"], "pause", "draining"],
    [["revoke"], "revoke", "revoked"],
  ] as const)("req-027 after %j, %s is refused %s and writes nothing", async (before, command, reason) => {
    const deps = fakeDependencies();
    for (const earlier of before) await apply(deps, earlier);

    await expect(controlWorker(deps, control(command))).resolves.toEqual({ kind: "refused", reason });

    await expect(deps.workers.controlEvents(WORKER)).resolves.toHaveLength(before.length);
    expect(deps.security.events).toEqual([]);
  });

  it.each(["triage", "fixer", "discovery"] as const)(
    "req-027 a %s role is denied with a denied-worker-control security event",
    async (role) => {
      const deps = fakeDependencies();

      await expect(controlWorker(deps, control("pause", { role, actorId: "bot-1" }))).resolves.toEqual({ kind: "denied" });

      expect(deps.security.events).toEqual([
        {
          kind: "denied-worker-control",
          occurredAt: expect.stringMatching(/^2026-01-01T/),
          actorId: "bot-1",
          role,
          workerId: WORKER,
          action: "pause",
          reason: "role",
          correlationId: "corr-control",
        },
      ]);
      await expect(deps.workers.getControl(WORKER)).resolves.toBeUndefined();
      await expect(deps.workers.controlEvents(WORKER)).resolves.toEqual([]);
    },
  );

  it.each(["workerId", "actorId", "reason", "correlationId"] as const)(
    "req-027 a blank %s is an invalid-command before the role check and writes nothing",
    async (field) => {
      for (const blank of BLANKS) {
        const deps = fakeDependencies();

        const outcome = await controlWorker(deps, control("pause", { [field]: blank, role: "triage" }));

        expect(outcome).toMatchObject({ kind: "invalid-command", detail: expect.any(String) });
        expect(deps.security.events).toEqual([]);
        await expect(deps.workers.controlEvents(WORKER)).resolves.toEqual([]);
      }
    },
  );

  it("req-027 an unknown command is an invalid-command and writes nothing", async () => {
    const deps = fakeDependencies();

    const outcome = await controlWorker(deps, control("restart" as WorkerCommand));

    expect(outcome.kind).toBe("invalid-command");
    expect(deps.security.events).toEqual([]);
    await expect(deps.workers.controlEvents(WORKER)).resolves.toEqual([]);
  });

  it("req-027 a lost race gives conflict and writes no event", async () => {
    const deps = fakeDependencies();
    await apply(deps, "pause");
    // The read is stale: it misses the control that another writer has already applied.
    vi.spyOn(deps.workers, "getControl").mockResolvedValueOnce(undefined);

    await expect(controlWorker(deps, control("drain"))).resolves.toEqual({ kind: "conflict" });

    await expect(deps.workers.controlEvents(WORKER)).resolves.toHaveLength(1);
    await expect(deps.workers.getControl(WORKER)).resolves.toMatchObject({ state: "paused", version: 1 });
  });
});

describe("req-027-worker-controls-and-checkpoints: AC-2 the gate and checkpoints", () => {
  it.each(["pause", "drain", "revoke"] as const)(
    "req-027 after %s a step is held with no checkpoint and no use case run",
    async (command) => {
      const deps = fakeDependencies();
      const findingId = await seedCandidate(deps);
      await apply(deps, command);
      const state = (await deps.workers.getControl(WORKER))?.state;

      await expect(run(deps, triageStep(findingId))).resolves.toEqual({ kind: "held", state });

      await expect(deps.workers.checkpoints(WORKER, 10)).resolves.toEqual([]);
      await expect(deps.store.get(findingId)).resolves.toMatchObject({ state: "Candidate" });
    },
  );

  it("req-027 a worker with no stored control runs the step and stores one finished checkpoint", async () => {
    const deps = fakeDependencies();
    const findingId = await seedCandidate(deps);
    const step = triageStep(findingId);

    const result = await ran(deps, step);

    expect(result.outcome).toMatchObject({ kind: "triaged" });
    const checkpoints = await deps.workers.checkpoints(WORKER, 10);
    expect(checkpoints).toEqual([
      {
        id: result.checkpointId,
        workerId: WORKER,
        step,
        replayOf: null,
        correlationId: "corr-step",
        startedAt: expect.stringMatching(/^2026-01-01T/),
        finishedAt: expect.stringMatching(/^2026-01-01T/),
        status: "finished",
        outcomeKind: "triaged",
        errorType: null,
      },
    ]);
  });

  it("req-027 the checkpoint is stored as started before the step runs", async () => {
    const deps = fakeDependencies();
    const findingId = await seedCandidate(deps);
    const original = deps.store.get.bind(deps.store);
    const seen: unknown[] = [];
    vi.spyOn(deps.store, "get").mockImplementationOnce(async (id) => {
      seen.push(...(await deps.workers.checkpoints(WORKER, 10)));
      return original(id);
    });

    await ran(deps, triageStep(findingId));

    expect(seen).toEqual([
      expect.objectContaining({ status: "started", finishedAt: null, outcomeKind: null, errorType: null }),
    ]);
  });

  it("req-027 a resumed worker runs again", async () => {
    const deps = fakeDependencies();
    const findingId = await seedCandidate(deps);
    await apply(deps, "pause");
    await apply(deps, "resume");

    await expect(run(deps, triageStep(findingId))).resolves.toMatchObject({ kind: "ran" });
  });

  it("req-027 a discovery step runs runDiscovery and records its outcome kind", async () => {
    const deps = fakeDependencies();
    const step: WorkerStep = { kind: "discovery", command: { catalogue: exampleCatalogue(), correlationId: "corr-disc" } };

    const result = await ran(deps, step);

    expect(result.outcome.kind).toBe("observed");
    expect(deps.journeys.requests).toHaveLength(1);
    await expect(deps.workers.getCheckpoint(result.checkpointId)).resolves.toMatchObject({
      status: "finished",
      outcomeKind: "observed",
    });
  });

  it.each([
    "https://git.example/shop.git",
    "/srv/repos/shop",
  ])("req-027 a fix step with remote %s runs fixFinding and records its outcome kind", async (remoteUrl) => {
    const deps = fakeDependencies();

    const result = await ran(deps, fixStep(remoteUrl));

    expect(result.outcome).toEqual({ kind: "not-found" });
    await expect(deps.workers.getCheckpoint(result.checkpointId)).resolves.toMatchObject({
      status: "finished",
      outcomeKind: "not-found",
    });
  });

  it.each([
    "https://user:secret@example.test/repo.git",
    "https://user@example.test/repo.git",
    "https://:secret@example.test/repo.git",
  ])("req-027 a fix step with remote %s is an invalid-command and stores nothing", async (remoteUrl) => {
    const deps = fakeDependencies();

    const result = await run(deps, fixStep(remoteUrl));

    expect(result.kind).toBe("invalid-command");
    expect(JSON.stringify(result)).not.toContain("secret");
    await expect(deps.workers.checkpoints(WORKER, 10)).resolves.toEqual([]);
  });

  it.each(["workerId", "correlationId", "replayOf"] as const)(
    "req-027 a blank %s on a step is an invalid-command and stores nothing",
    async (field) => {
      for (const blank of BLANKS) {
        const deps = fakeDependencies();
        const findingId = await seedCandidate(deps);

        const result = await runWorkerStep(deps, {
          workerId: WORKER,
          step: triageStep(findingId),
          correlationId: "corr-step",
          [field]: blank,
        });

        expect(result.kind).toBe("invalid-command");
        await expect(deps.workers.checkpoints(WORKER, 10)).resolves.toEqual([]);
        await expect(deps.store.get(findingId)).resolves.toMatchObject({ state: "Candidate" });
      }
    },
  );

  it("req-027 a use case invalid-command is a ran step with that outcome kind", async () => {
    const deps = fakeDependencies();

    const result = await ran(deps, triageStep("finding-1", ""));

    expect(result.outcome.kind).toBe("invalid-command");
    await expect(deps.workers.getCheckpoint(result.checkpointId)).resolves.toMatchObject({
      status: "finished",
      outcomeKind: "invalid-command",
    });
  });

  it("req-027 a throwing step leaves one failed checkpoint with the error class name and rethrows", async () => {
    class StoreDownError extends Error {}
    const deps = fakeDependencies();
    const error = new StoreDownError("database down");
    vi.spyOn(deps.store, "get").mockRejectedValueOnce(error);

    await expect(run(deps, triageStep("finding-1"))).rejects.toBe(error);

    await expect(deps.workers.checkpoints(WORKER, 10)).resolves.toEqual([
      expect.objectContaining({
        status: "failed",
        finishedAt: expect.any(String),
        outcomeKind: null,
        errorType: "StoreDownError",
      }),
    ]);
  });
});

describe("req-027-worker-controls-and-checkpoints: AC-3 replay", () => {
  it("req-027 a replay stores a new checkpoint linked to the original with the same worker and step", async () => {
    const deps = fakeDependencies();
    const step = fixStep("https://git.example/shop.git");
    const first = await ran(deps, step);

    const result = await replay(deps, first.checkpointId);

    if (result.kind !== "ran") throw new Error(`expected ran, got ${result.kind}`);
    expect(result.checkpointId).not.toBe(first.checkpointId);
    await expect(deps.workers.getCheckpoint(result.checkpointId)).resolves.toMatchObject({
      workerId: WORKER,
      step,
      replayOf: first.checkpointId,
      correlationId: "corr-replay",
      status: "finished",
    });
    await expect(deps.workers.getCheckpoint(first.checkpointId)).resolves.toMatchObject({ replayOf: null });
  });

  it("req-027 replaying a committed triage step leaves the finding state and events unchanged", async () => {
    const deps = fakeDependencies();
    const findingId = await seedCandidate(deps);
    const first = await ran(deps, triageStep(findingId));
    const finding = await deps.store.get(findingId);
    const events = await deps.store.events(findingId);

    const result = await replay(deps, first.checkpointId);

    expect(result).toMatchObject({ kind: "ran", outcome: { kind: "not-candidate" } });
    await expect(deps.store.get(findingId)).resolves.toEqual(finding);
    await expect(deps.store.events(findingId)).resolves.toEqual(events);
  });

  it("req-027 a replay for a paused worker is held and stores no new checkpoint", async () => {
    const deps = fakeDependencies();
    const first = await ran(deps, fixStep("https://git.example/shop.git"));
    await apply(deps, "pause");

    await expect(replay(deps, first.checkpointId)).resolves.toEqual({ kind: "held", state: "paused" });

    await expect(deps.workers.checkpoints(WORKER, 10)).resolves.toHaveLength(1);
  });

  it("req-027 a non-human replay is denied with a replay security event and runs nothing", async () => {
    const deps = fakeDependencies();
    const first = await ran(deps, fixStep("https://git.example/shop.git"));

    await expect(replay(deps, first.checkpointId, { role: "triage", actorId: "bot-1" })).resolves.toEqual({
      kind: "denied",
    });

    expect(deps.security.events).toEqual([
      {
        kind: "denied-worker-control",
        occurredAt: expect.stringMatching(/^2026-01-01T/),
        actorId: "bot-1",
        role: "triage",
        workerId: expect.any(String),
        action: "replay",
        reason: "role",
        correlationId: "corr-replay",
      },
    ]);
    await expect(deps.workers.checkpoints(WORKER, 10)).resolves.toHaveLength(1);
  });

  it("req-027 an unknown checkpoint id gives not-found", async () => {
    const deps = fakeDependencies();

    await expect(replay(deps, "checkpoint-missing")).resolves.toEqual({ kind: "not-found" });
  });

  it.each(["checkpointId", "actorId", "correlationId"] as const)(
    "req-027 a blank %s on a replay is an invalid-command",
    async (field) => {
      for (const blank of BLANKS) {
        const deps = fakeDependencies();

        const result = await replay(deps, "checkpoint-1", { [field]: blank, role: "triage" });

        expect(result.kind).toBe("invalid-command");
        expect(deps.security.events).toEqual([]);
      }
    },
  );
});

describe("req-027-worker-controls-and-checkpoints: refusal details and failure edges", () => {
  it.each(["workerId", "actorId", "reason", "correlationId"] as const)("req-027 a blank %s is named in the control detail", async (field) => {
    await expect(controlWorker(fakeDependencies(), control("pause", { [field]: " " }))).resolves.toEqual({
      kind: "invalid-command",
      detail: `${field} must not be blank`,
    });
  });

  it("req-027 an unknown command, a blank step field, a blank replay field and a credential URL say why", async () => {
    const deps = fakeDependencies();

    await expect(controlWorker(deps, control("halt" as WorkerCommand))).resolves.toEqual({
      kind: "invalid-command",
      detail: "unknown worker command",
    });
    await expect(run(deps, triageStep("finding-1"), " ")).resolves.toEqual({
      kind: "invalid-command",
      detail: "correlationId must not be blank",
    });
    await expect(replay(deps, " ")).resolves.toEqual({ kind: "invalid-command", detail: "checkpointId must not be blank" });
    await expect(run(deps, fixStep("https://user:secret@git.example/repo.git"))).resolves.toEqual({
      kind: "invalid-command",
      detail: "workspace.remoteUrl must not carry a user name or password",
    });
  });

  it("req-027 a denied replay of an unknown checkpoint names the worker unknown", async () => {
    const deps = fakeDependencies();

    await expect(replay(deps, "checkpoint-missing", { role: "triage" })).resolves.toEqual({ kind: "denied" });

    expect(deps.security.events).toMatchObject([{ kind: "denied-worker-control", workerId: "unknown", action: "replay" }]);
  });

  it("req-027 an error before the checkpoint starts finishes no checkpoint", async () => {
    const deps = fakeDependencies();
    const error = new Error("store down");
    vi.spyOn(deps.workers, "getControl").mockRejectedValue(error);
    const finish = vi.spyOn(deps.workers, "finishCheckpoint");

    await expect(run(deps, triageStep("finding-1"))).rejects.toBe(error);

    expect(finish).not.toHaveBeenCalled();
  });

  it("req-027 a thrown value that is no Error is stored with the error type Error", async () => {
    const deps = fakeDependencies();
    const findingId = await seedCandidate(deps);
    vi.spyOn(deps.store, "get").mockRejectedValue("boom");

    await expect(run(deps, triageStep(findingId))).rejects.toBe("boom");

    await expect(deps.workers.checkpoints(WORKER, 1)).resolves.toMatchObject([{ status: "failed", errorType: "Error" }]);
  });
});
