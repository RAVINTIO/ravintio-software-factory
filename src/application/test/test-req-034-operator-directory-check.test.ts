// REGRESSION-CANDIDATE: covers the operator directory check on human-only actions, tagged for human review
import { describe, expect, it } from "vitest";
import { controlWorker, pruneCheckpoints, replayCheckpoint } from "../src/index.ts";
import type { Role } from "@ravintio/domain";
import { FIXED_TIME, InMemoryOperatorDirectory, fakeDependencies } from "@ravintio/test-support";

type Deps = ReturnType<typeof fakeDependencies>;
type Who = { readonly actorId: string; readonly role: Role; readonly correlationId: string };

const OLD = new Date(Date.parse(FIXED_TIME) - 31 * 86_400_000).toISOString();

const listed: Who = { actorId: "operator-1", role: "human", correlationId: "corr-1" };
const unlisted: Who = { ...listed, actorId: "operator-2" };

const listedDeps = (): Deps => fakeDependencies({ operators: new InMemoryOperatorDirectory(["operator-1"]) });

function spyDeps() {
  const asked: string[] = [];
  const operators = {
    isOperator: async (actorId: string): Promise<boolean> => {
      asked.push(actorId);
      return actorId === "operator-1";
    },
  };
  return { deps: fakeDependencies({ operators }), asked };
}

async function seed(deps: Deps, id = "checkpoint-1"): Promise<void> {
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
  await deps.workers.finishCheckpoint(id, {
    status: "finished",
    finishedAt: OLD,
    outcomeKind: "triaged",
    errorType: null,
  });
}

const pause = (deps: Deps, who: Who) =>
  controlWorker(deps, { ...who, workerId: "worker-2", command: "pause", reason: "maintenance" });
const replay = (deps: Deps, who: Who) => replayCheckpoint(deps, { ...who, checkpointId: "checkpoint-1" });
const prune = (deps: Deps, who: Who) => pruneCheckpoints(deps, { ...who, olderThanDays: 30 });

const ACTIONS = [
  {
    name: "controlWorker",
    run: pause,
    event: { kind: "denied-worker-control", workerId: "worker-2", action: "pause" },
  },
  {
    name: "replayCheckpoint",
    run: replay,
    event: { kind: "denied-worker-control", workerId: "worker-1", action: "replay" },
  },
  { name: "pruneCheckpoints", run: prune, event: { kind: "denied-checkpoint-prune" } },
];

async function expectUnchanged(deps: Deps): Promise<void> {
  await expect(deps.workers.controlEvents("worker-2")).resolves.toEqual([]);
  await expect(deps.workers.getControl("worker-2")).resolves.toBeUndefined();
  const checkpoints = await deps.workers.checkpoints("worker-1", 100);
  expect(checkpoints.map((checkpoint) => checkpoint.id)).toEqual(["checkpoint-1"]);
}

describe("req-034-operator-directory-check: AC-1 a listed operator acts", () => {
  it("pauses, replays and prunes with no security event", async () => {
    const deps = listedDeps();
    await seed(deps);
    // The replay keeps checkpoint-1 from pruning, so a second old checkpoint is the one to go.
    await seed(deps, "checkpoint-2");

    await expect(pause(deps, listed)).resolves.toMatchObject({ kind: "applied" });
    await expect(replay(deps, listed)).resolves.toMatchObject({ kind: "ran" });
    await expect(prune(deps, listed)).resolves.toMatchObject({ kind: "pruned", removed: 1 });
    expect(deps.security.events).toEqual([]);
  });
});

describe("req-034-operator-directory-check: AC-2 an unlisted human gets denied", () => {
  it.each(ACTIONS)("denies $name, changes nothing and records one event", async ({ run, event }) => {
    const deps = listedDeps();
    await seed(deps);

    await expect(run(deps, unlisted)).resolves.toEqual({ kind: "denied" });
    expect(deps.security.events).toEqual([
      { ...event, ...unlisted, occurredAt: FIXED_TIME, reason: "unregistered-operator" },
    ]);
    await expectUnchanged(deps);
  });
});

describe("req-034-operator-directory-check: AC-3 a role denial keeps its reason and order", () => {
  it.each(ACTIONS)("denies a triage role on $name with reason role, without asking the directory", async ({ run, event }) => {
    const { deps, asked } = spyDeps();
    await seed(deps);
    const triage: Who = { ...listed, role: "triage" };

    await expect(run(deps, triage)).resolves.toEqual({ kind: "denied" });
    expect(deps.security.events).toEqual([{ ...event, ...triage, occurredAt: FIXED_TIME, reason: "role" }]);
    expect(asked).toEqual([]);
    await expectUnchanged(deps);
  });

  it.each(ACTIONS)("refuses a blank field on $name before asking the directory", async ({ run }) => {
    const { deps, asked } = spyDeps();
    await seed(deps);

    await expect(run(deps, { ...unlisted, correlationId: "  " })).resolves.toEqual({
      kind: "invalid-command",
      detail: "correlationId must not be blank",
    });
    expect(deps.security.events).toEqual([]);
    expect(asked).toEqual([]);
    await expectUnchanged(deps);
  });
});
