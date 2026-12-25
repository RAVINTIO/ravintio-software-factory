// REGRESSION-CANDIDATE: covers faultyDependencies and the discovery, triage and fix workers under injected faults, tagged for human review
import { describe, expect, it } from "vitest";
import { fixFinding, recordCandidate, replayCheckpoint, runDiscovery, runWorkerStep, transitionFinding } from "@ravintio/application";
import type { Dependencies, FixFindingCommand, RawJourney, WorkerStep } from "@ravintio/application";
import { fixBranchName, parseCatalogue, type Catalogue } from "@ravintio/domain";
import { FakeJourneyRunner, exampleCatalogueText, fakeDependencies, faultyDependencies } from "@ravintio/test-support";
import type { Fault } from "@ravintio/test-support";

type Base = ReturnType<typeof fakeDependencies>;

const WORKER = "resilience-worker";
const PAGE_ERROR = "TypeError: cannot read price of undefined";
const SOURCE_PATH = "src/cart.ts";
const TEST_PATH = "src/cart.test.ts";
const ENVIRONMENT = {
  browserName: "chromium",
  browserVersion: "0.0.0",
  viewport: { width: 1280, height: 800 },
  locale: "en-GB",
} as const;
const WORKSPACE = {
  remoteUrl: "https://git.example/shop.git",
  baseBranch: "main",
  checkCommand: ["pnpm", "test"],
  checkTimeoutMs: 60_000,
} as const;

function catalogueFrom(text: string): Catalogue {
  const parsed = parseCatalogue(JSON.parse(text));
  if (parsed.kind !== "valid") throw new Error("catalogue must be valid");
  return parsed.catalogue;
}

const exampleCatalogue = (): Catalogue => catalogueFrom(exampleCatalogueText());

// The first entry on Chromium desktop only, so every run selects the same combination.
function singleCombinationCatalogue(): Catalogue {
  const base = JSON.parse(exampleCatalogueText()) as { entries: Record<string, unknown>[] };
  const entry = { ...base.entries[0], browsers: ["chromium"], viewports: ["desktop"] };
  return catalogueFrom(JSON.stringify({ ...base, entries: [entry] }));
}

function firstEntry(catalogue: Catalogue) {
  const entry = catalogue.entries[0];
  if (entry === undefined) throw new Error("catalogue has no entry");
  return entry;
}

function journey(startUrl: string, overrides: Partial<RawJourney> = {}): RawJourney {
  return {
    outcome: "completed",
    startUrl,
    startedAt: "2026-01-01T00:00:00.000Z",
    finishedAt: "2026-01-01T00:00:01.000Z",
    console: [],
    pageErrors: [PAGE_ERROR],
    failedRequests: [],
    blockedRequests: [],
    screenshot: null,
    environment: ENVIRONMENT,
    ...overrides,
  };
}

function baseDeps(): Base {
  return { ...fakeDependencies(), journeys: new FakeJourneyRunner((request) => journey(request.startUrl)) };
}

function run(deps: Dependencies, step: WorkerStep, correlationId = "corr-step") {
  return runWorkerStep(deps, { workerId: WORKER, step, correlationId });
}

function replay(deps: Dependencies, checkpointId: string) {
  return replayCheckpoint(deps, { checkpointId, actorId: "operator-1", role: "human", correlationId: "corr-replay" });
}

async function lastCheckpointId(base: Base): Promise<string> {
  const [latest] = await base.workers.checkpoints(WORKER, 1);
  if (latest === undefined) throw new Error("expected a checkpoint");
  return latest.id;
}

async function seedCandidate(base: Base, catalogue: Catalogue): Promise<string> {
  const entry = firstEntry(catalogue);
  const outcome = await recordCandidate(base, {
    idempotencyKey: "candidate:obs-1:0",
    actorId: "discovery-worker",
    role: "discovery",
    correlationId: "corr-seed",
    reason: "page-error signal from observation obs-1",
    evidenceRefs: ["observation:obs-1"],
  });
  if (outcome.kind !== "committed") throw new Error("expected a committed candidate");
  await base.signals.record({
    findingId: outcome.finding.id,
    observationId: "obs-1",
    entryId: entry.id,
    viewport: "desktop",
    browser: "chromium",
    category: "page-error",
    message: PAGE_ERROR,
    url: `https://${entry.allowedHosts[0] ?? ""}${entry.startRoute}`,
    recordedAt: "2026-01-01T00:00:00.000Z",
  });
  return outcome.finding.id;
}

// A Ready finding with its observation, seeded through the base so fault counts start at zero.
async function seedReady(base: Base, catalogue: Catalogue): Promise<string> {
  const findingId = await seedCandidate(base, catalogue);
  const entry = firstEntry(catalogue);
  await base.observations.record({
    id: "obs-1",
    selectionId: "sel-1",
    entryId: entry.id,
    viewport: "desktop",
    browser: "chromium",
    catalogueVersion: catalogue.version,
    startUrl: `https://${entry.allowedHosts[0] ?? ""}${entry.startRoute}`,
    outcome: "completed",
    startedAt: "2026-01-01T00:00:00.000Z",
    finishedAt: "2026-01-01T00:00:01.000Z",
    environment: ENVIRONMENT,
    evidence: { console: [], pageErrors: [{ message: PAGE_ERROR, truncated: false }], failedRequests: [], blockedRequests: [] },
    artefacts: [],
    redactions: 0,
    dropped: { console: 0, pageErrors: 0, failedRequests: 0, blockedRequests: 0, screenshots: 0 },
    correlationId: "corr-seed",
  });
  for (const [index, to] of (["Triaging", "Ready"] as const).entries()) {
    const moved = await transitionFinding(base, {
      idempotencyKey: `seed:${findingId}:${to}`,
      findingId,
      expectedVersion: index + 1,
      actorId: "triage-worker",
      role: "triage",
      to,
      correlationId: "corr-seed",
      reason: `seed ${to}`,
      evidenceRefs: to === "Ready" ? ["observation:obs-1"] : [],
    });
    if (moved.kind !== "committed") throw new Error(`seed transition to ${to} failed`);
  }
  return findingId;
}

function fixCommand(findingId: string, catalogue: Catalogue): FixFindingCommand {
  return {
    findingId,
    actorId: "fixer-worker",
    correlationId: "corr-fix",
    catalogue,
    workspace: WORKSPACE,
    contextPaths: [SOURCE_PATH],
    model: { modelId: "test-model", pricing: { inputPerMillionUsd: 4, outputPerMillionUsd: 20 }, spendLimit: { limitUsd: 100, windowHours: 24 } },
    leaseTtlSeconds: 600,
    journeyTimeoutMs: 5_000,
  };
}

// A workspace, a proposal and two checks that prove the fix, so the run reaches the pull request.
function scriptHappyFix(base: Base): void {
  base.workspaces.setFiles({ [SOURCE_PATH]: "export const price = (item) => item.price.amount;\n", [TEST_PATH]: "" });
  base.models.queue({
    kind: "completed",
    text: JSON.stringify({
      diagnosis: "price is read from an undefined price object",
      sourcePath: SOURCE_PATH,
      testPath: TEST_PATH,
      sourceContent: "export const price = (item) => item.price?.amount ?? 0;\n",
      testContent: "import { it } from 'vitest';\nit('prices a missing price', () => {});\n",
      risk: "low",
      uncertainty: "none",
      confidence: 0.6,
      refused: false,
    }),
    inputTokens: 100,
    outputTokens: 50,
  });
  base.workspaces.queueCheck({ exitCode: 1, timedOut: false, output: "exit 1" });
  base.workspaces.queueCheck({ exitCode: 0, timedOut: false, output: "exit 0" });
}

describe("req-042 worker-resilience: AC-1 a fault fires once on its call", () => {
  async function candidate(deps: Dependencies, key: string) {
    return recordCandidate(deps, {
      idempotencyKey: key,
      actorId: "discovery-worker",
      role: "discovery",
      correlationId: "corr-ac1",
      reason: "page-error signal",
      evidenceRefs: [],
    });
  }

  it("req-042 AC-1 a throws fault on store.commit at call 2 throws only there and the count is 3", async () => {
    const base = fakeDependencies();
    const error = new Error("test-store-down");
    const faulty = faultyDependencies(base, [{ port: "store", method: "commit", onCall: 2, effect: { throws: error } }]);

    await expect(candidate(faulty.deps, "key-1")).resolves.toMatchObject({ kind: "committed" });
    await expect(candidate(faulty.deps, "key-2")).rejects.toBe(error);
    await expect(candidate(faulty.deps, "key-3")).resolves.toMatchObject({ kind: "committed" });

    expect(faulty.calls("store", "commit")).toBe(3);
    await expect(base.store.outcomeFor("key-1")).resolves.toMatchObject({ kind: "committed" });
    await expect(base.store.outcomeFor("key-2")).resolves.toBeUndefined();
    await expect(base.store.outcomeFor("key-3")).resolves.toMatchObject({ kind: "committed" });
    expect(base.store.allEvents()).toHaveLength(2);
  });

  it("req-042 AC-1 a returns fault resolves to its value without reaching the base port", async () => {
    const base = fakeDependencies();
    const faulty = faultyDependencies(base, [
      { port: "store", method: "commit", onCall: 1, effect: { returns: { kind: "version-conflict", actualVersion: 7 } } },
    ]);

    const outcome = await candidate(faulty.deps, "key-1");

    expect(outcome).toMatchObject({ kind: "version-conflict", actualVersion: 7 });
    expect(faulty.calls("store", "commit")).toBe(1);
    expect(base.store.allEvents()).toEqual([]);
  });

  it("req-042 AC-1 calls counts a method with no fault, and other members pass through", async () => {
    const base = fakeDependencies();
    const faulty = faultyDependencies(base, []);

    await faulty.deps.store.get("finding-missing");
    await faulty.deps.store.get("finding-missing");

    expect(faulty.calls("store", "get")).toBe(2);
    expect(faulty.calls("store", "commit")).toBe(0);
    expect(faulty.deps.models.name).toBe(base.models.name);
    expect(faulty.deps.clock.now()).toMatch(/^2026-01-01T/);
    expect(faulty.calls("clock", "now")).toBe(1);
  });
});

describe("req-042 worker-resilience: AC-2 a bad target fails at build", () => {
  it("req-042 AC-2 an unknown method throws unknown fault target store.missing", () => {
    const faults: Fault[] = [{ port: "store", method: "missing", onCall: 1, effect: { throws: new Error("test-unused") } }];

    expect(() => faultyDependencies(fakeDependencies(), faults)).toThrow(new Error("unknown fault target store.missing"));
  });

  it("req-042 AC-2 an unknown port throws unknown fault target with the port and method", () => {
    const faults: Fault[] = [
      { port: "nowhere" as keyof Dependencies, method: "get", onCall: 1, effect: { throws: new Error("test-unused") } },
    ];

    expect(() => faultyDependencies(fakeDependencies(), faults)).toThrow(new Error("unknown fault target nowhere.get"));
  });
});

describe("req-042 worker-resilience: AC-3 discovery loses no work", () => {
  it("req-042 AC-3 a journey timeout records the partial observation and its candidates", async () => {
    const base = baseDeps();
    const catalogue = singleCombinationCatalogue();
    const entry = firstEntry(catalogue);
    const partial = journey(`https://${entry.allowedHosts[0] ?? ""}${entry.startRoute}`, {
      outcome: "timeout",
      console: [{ level: "warning", text: "slow script" }],
    });
    const faulty = faultyDependencies(base, [{ port: "journeys", method: "run", onCall: 1, effect: { returns: partial } }]);

    const outcome = await runDiscovery(faulty.deps, { catalogue, correlationId: "corr-disc" });

    if (outcome.kind !== "observed") throw new Error(`expected observed, got ${outcome.kind}`);
    expect(faulty.calls("journeys", "run")).toBe(1);
    expect(base.journeys.requests).toHaveLength(0);
    expect(outcome.observation.outcome).toBe("timeout");
    expect(outcome.observation.evidence.console).toEqual([{ level: "warning", text: "slow script", truncated: false }]);
    expect(outcome.observation.evidence.pageErrors).toEqual([{ message: PAGE_ERROR, truncated: false }]);
    await expect(base.observations.get(outcome.observation.id)).resolves.toEqual(outcome.observation);
    expect(outcome.candidates).toHaveLength(2);
    const categories = await Promise.all(outcome.candidates.map(async (id) => (await base.signals.get(id))?.category));
    expect(categories).toEqual(["timeout", "page-error"]);
    expect(base.store.allEvents()).toHaveLength(2);
  });

  it("req-042 AC-3 a store commit that throws on the first call leaves no half-made finding, and a replay makes one", async () => {
    const base = baseDeps();
    const error = new Error("test-store-down");
    const faulty = faultyDependencies(base, [{ port: "store", method: "commit", onCall: 1, effect: { throws: error } }]);
    const step: WorkerStep = { kind: "discovery", command: { catalogue: singleCombinationCatalogue(), correlationId: "corr-disc" } };

    await expect(run(faulty.deps, step)).rejects.toBe(error);

    expect(faulty.calls("store", "commit")).toBe(1);
    expect(base.store.allEvents()).toEqual([]);
    const [observation] = await base.observations.recent(1);
    if (observation === undefined) throw new Error("expected the observation");
    await expect(base.store.outcomeFor(`candidate:${observation.id}:0`)).resolves.toBeUndefined();

    const replayed = await replay(faulty.deps, await lastCheckpointId(base));

    if (replayed.kind !== "ran" || replayed.outcome.kind !== "observed") throw new Error("expected an observed replay");
    expect(replayed.outcome.candidates).toHaveLength(1);
    expect(faulty.calls("store", "commit")).toBe(2);
    expect(base.store.allEvents().filter((e) => e.toState === "Candidate")).toHaveLength(1);
  });
});

describe("req-042 worker-resilience: AC-3 triage loses no work", () => {
  function triageStep(findingId: string, catalogue: Catalogue): WorkerStep {
    return { kind: "triage", command: { findingId, catalogue, actorId: "triage-worker", correlationId: "corr-triage" } };
  }

  it("req-042 AC-3 a duplicate delivery of one triage step makes one decision", async () => {
    const base = baseDeps();
    const catalogue = exampleCatalogue();
    const findingId = await seedCandidate(base, catalogue);
    const faulty = faultyDependencies(base, []);

    const first = await run(faulty.deps, triageStep(findingId, catalogue));
    const second = await run(faulty.deps, triageStep(findingId, catalogue));

    expect(first).toMatchObject({ kind: "ran", outcome: { kind: "triaged", decision: "deferred" } });
    expect(second).toMatchObject({ kind: "ran", outcome: { kind: "not-candidate", state: "Triaging" } });
    expect(faulty.calls("triage", "record")).toBe(1);
    expect(faulty.calls("triage", "register")).toBe(1);
    await expect(base.triage.decisions(findingId)).resolves.toHaveLength(1);
    expect(base.store.allEvents().filter((e) => e.toState === "Triaging")).toHaveLength(1);
  });

  it("req-042 AC-3 a crash after the claim transition resumes on replay and records one decision", async () => {
    const base = baseDeps();
    const catalogue = exampleCatalogue();
    const findingId = await seedCandidate(base, catalogue);
    const error = new Error("test-crash");
    const faulty = faultyDependencies(base, [{ port: "triage", method: "record", onCall: 1, effect: { throws: error } }]);

    await expect(run(faulty.deps, triageStep(findingId, catalogue))).rejects.toBe(error);
    await expect(base.store.get(findingId)).resolves.toMatchObject({ state: "Triaging" });
    const claims = (await base.store.events(findingId)).filter((e) => e.toState === "Triaging");

    const replayed = await replay(faulty.deps, await lastCheckpointId(base));

    expect(replayed).toMatchObject({ kind: "ran", outcome: { kind: "triaged" } });
    expect(faulty.calls("triage", "record")).toBe(2);
    await expect(base.triage.decisions(findingId)).resolves.toHaveLength(1);
    const after = await base.store.events(findingId);
    expect(after.filter((e) => e.toState === "Triaging")).toEqual(claims);
  });

  it("req-042 AC-3 a crash after a reject move leaves the finding Rejected, and a replay does not resume it", async () => {
    const base = baseDeps();
    const catalogue = exampleCatalogue();
    const outcome = await recordCandidate(base, {
      idempotencyKey: "candidate:obs-9:0",
      actorId: "discovery-worker",
      role: "discovery",
      correlationId: "corr-seed",
      reason: "page-error signal from observation obs-9",
      evidenceRefs: ["observation:obs-9"],
    });
    if (outcome.kind !== "committed") throw new Error("expected a committed candidate");
    const findingId = outcome.finding.id;
    await base.signals.record({
      findingId,
      observationId: "obs-9",
      entryId: "test-missing-entry",
      viewport: "desktop",
      browser: "chromium",
      category: "page-error",
      message: PAGE_ERROR,
      url: "https://shop.example/",
      recordedAt: "2026-01-01T00:00:00.000Z",
    });
    const error = new Error("test-crash");
    const faulty = faultyDependencies(base, [{ port: "triage", method: "record", onCall: 1, effect: { throws: error } }]);

    await expect(run(faulty.deps, triageStep(findingId, catalogue))).rejects.toBe(error);
    const replayed = await replay(faulty.deps, await lastCheckpointId(base));

    expect(replayed).toMatchObject({ kind: "ran", outcome: { kind: "not-candidate", state: "Rejected" } });
    expect(faulty.calls("triage", "record")).toBe(1);
    await expect(base.triage.decisions(findingId)).resolves.toEqual([]);
  });

  it("req-042 AC-3 a second triage run after a recorded decision changes nothing", async () => {
    const base = baseDeps();
    const catalogue = exampleCatalogue();
    const findingId = await seedCandidate(base, catalogue);
    await run(base, triageStep(findingId, catalogue));
    const finding = await base.store.get(findingId);
    const decisions = await base.triage.decisions(findingId);

    const again = await run(base, triageStep(findingId, catalogue));

    expect(again).toMatchObject({ kind: "ran", outcome: { kind: "not-candidate" } });
    await expect(base.store.get(findingId)).resolves.toEqual(finding);
    await expect(base.triage.decisions(findingId)).resolves.toEqual(decisions);
  });
});

describe("req-042 worker-resilience: AC-3 fix loses no work", () => {
  it("req-042 AC-3 a model timeout gives model-unavailable and keeps InProgress", async () => {
    const base = baseDeps();
    const catalogue = exampleCatalogue();
    const findingId = await seedReady(base, catalogue);
    base.workspaces.setFiles({ [SOURCE_PATH]: "export const price = 1;\n" });
    const faulty = faultyDependencies(base, [
      { port: "models", method: "complete", onCall: 1, effect: { returns: { kind: "failed", category: "timeout", detail: "test-timeout" } } },
    ]);

    const outcome = await fixFinding(faulty.deps, fixCommand(findingId, catalogue));

    expect(outcome).toEqual({ kind: "model-unavailable", category: "timeout" });
    expect(faulty.calls("models", "complete")).toBe(1);
    expect(base.models.requests).toHaveLength(0);
    await expect(base.store.get(findingId)).resolves.toMatchObject({ state: "InProgress" });
    expect(base.store.allEvents().filter((e) => e.toState === "Blocked")).toEqual([]);
    await expect(base.leases.get(findingId)).resolves.toBeUndefined();
    expect(base.pullRequests.opened).toHaveLength(0);
  });

  it("req-042 AC-3 a pull request create that throws frees the lease and keeps InProgress", async () => {
    const base = baseDeps();
    const catalogue = exampleCatalogue();
    const findingId = await seedReady(base, catalogue);
    scriptHappyFix(base);
    const faulty = faultyDependencies(base, [
      { port: "pullRequests", method: "open", onCall: 1, effect: { throws: new Error("test-host-down") } },
    ]);

    const outcome = await fixFinding(faulty.deps, fixCommand(findingId, catalogue));

    expect(outcome).toMatchObject({ kind: "error", stage: "host" });
    expect(faulty.calls("pullRequests", "open")).toBe(1);
    expect(base.pullRequests.opened).toHaveLength(0);
    await expect(base.leases.get(findingId)).resolves.toBeUndefined();
    await expect(base.store.get(findingId)).resolves.toMatchObject({ state: "InProgress" });
    for (const workspace of base.workspaces.created) expect(workspace.disposed).toBe(true);
  });

  it("req-042 AC-3 a crash after the pull request opens is replayed onto the open pull request", async () => {
    const base = baseDeps();
    const catalogue = exampleCatalogue();
    const findingId = await seedReady(base, catalogue);
    scriptHappyFix(base);
    const error = new Error("test-store-down");
    // Commit 1 starts the fix; commit 2 would record PrOpen after the host opened the pull request.
    const faulty = faultyDependencies(base, [{ port: "store", method: "commit", onCall: 2, effect: { throws: error } }]);
    const step: WorkerStep = { kind: "fix", command: fixCommand(findingId, catalogue) };

    await expect(run(faulty.deps, step)).rejects.toBe(error);

    expect(base.pullRequests.opened).toHaveLength(1);
    await expect(base.store.get(findingId)).resolves.toMatchObject({ state: "InProgress" });
    await expect(base.leases.get(findingId)).resolves.toBeUndefined();

    const replayed = await replay(faulty.deps, await lastCheckpointId(base));

    const opened = base.pullRequests.byBranch(fixBranchName(findingId));
    expect(replayed).toMatchObject({ kind: "ran", outcome: { kind: "pr-open", reused: true, pullRequest: opened } });
    expect(faulty.calls("pullRequests", "open")).toBe(1);
    expect(faulty.calls("store", "commit")).toBe(3);
    expect(base.pullRequests.opened).toHaveLength(1);
    expect(base.models.requests).toHaveLength(1);
    await expect(base.store.get(findingId)).resolves.toMatchObject({ state: "PrOpen" });
    expect(base.store.allEvents().filter((e) => e.findingId === findingId && e.toState === "PrOpen")).toHaveLength(1);
  });
});
