// REGRESSION-CANDIDATE: covers fixFinding leasing a Ready finding, reproducing it, proving a model fix, and ending at one pull request or a reasoned block, tagged for human review
import { afterEach, describe, expect, it, vi } from "vitest";
import { TRANSIENT_MODEL_FAILURES, acquireLease, fixFinding, recordCandidate, transitionFinding } from "../src/index.ts";
import type { FixFindingCommand, FixFindingOutcome } from "../src/index.ts";
import type { RawJourney } from "../src/index.ts";
import {
  FIX_PROPOSAL_PROMPT,
  countChangedLines,
  dedupBasis,
  fixBranchName,
  normaliseRoute,
  normaliseSignal,
  parseCatalogue,
  renderPullRequest,
} from "@ravintio/domain";
import type { Catalogue } from "@ravintio/domain";
import { FakeFixWorkspace, FakeJourneyRunner, exampleCatalogueText, fakeDependencies } from "@ravintio/test-support";

const MODEL_ID = "test-model";
const PRICING = { inputPerMillionUsd: 4, outputPerMillionUsd: 20 };
const SOURCE_PATH = "src/cart.ts";
const TEST_PATH = "src/cart.test.ts";
const HELPER_PATH = "src/helpers.ts";
const ORIGINAL_SOURCE = "export const price = (item) => item.price.amount;\n";
const ORIGINAL_TEST = "import { it } from 'vitest';\nit('placeholder', () => {});\n";
const NEW_SOURCE = "export const price = (item) => item.price?.amount ?? 0;\n";
const NEW_TEST = "import { it, expect } from 'vitest';\nimport { price } from './cart.ts';\nit('prices a missing price', () => { expect(price({})).toBe(0); });\n";
const HELPER_TEXT = "export const helper = 42;\n";
const PAGE_ERROR = "TypeError: cannot read price of undefined";

const WORKSPACE = {
  remoteUrl: "https://git.example/shop.git",
  baseBranch: "main",
  checkCommand: ["pnpm", "test"],
  checkTimeoutMs: 60_000,
} as const;

type Deps = ReturnType<typeof makeDeps>;

function exampleCatalogue(): Catalogue {
  const parsed = parseCatalogue(JSON.parse(exampleCatalogueText()));
  if (parsed.kind !== "valid") throw new Error("catalogue must be valid");
  return parsed.catalogue;
}

function entryOf(catalogue: Catalogue) {
  const entry = catalogue.entries[0];
  if (entry === undefined) throw new Error("catalogue has no entry");
  return entry;
}

function journey(startUrl: string, pageErrors: readonly string[]): RawJourney {
  return {
    outcome: "completed",
    startUrl,
    startedAt: "2026-01-01T00:00:00.000Z",
    finishedAt: "2026-01-01T00:00:01.000Z",
    console: [],
    pageErrors: [...pageErrors],
    failedRequests: [],
    blockedRequests: [],
    screenshot: null,
    environment: { browserName: "chromium", browserVersion: "0.0.0", viewport: { width: 1280, height: 800 }, locale: "en-GB" },
  };
}

function makeDeps(reproduces = true) {
  const base = fakeDependencies();
  const journeys = new FakeJourneyRunner((request) => journey(request.startUrl, reproduces ? [PAGE_ERROR] : []));
  return { ...base, journeys };
}

function proposal(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    diagnosis: "price is read from an undefined price object",
    sourcePath: SOURCE_PATH,
    testPath: TEST_PATH,
    sourceContent: NEW_SOURCE,
    testContent: NEW_TEST,
    risk: "low, one expression changes",
    uncertainty: "the missing price may need a product decision",
    confidence: 0.6,
    refused: false,
    ...overrides,
  });
}

function completed(text: string) {
  return { kind: "completed" as const, text, inputTokens: 100, outputTokens: 50 };
}

function check(exitCode: number | null, timedOut = false) {
  return { exitCode, timedOut, output: `exit ${String(exitCode)}` };
}

type Seeded = { findingId: string; catalogue: Catalogue; entryId: string; startUrl: string };

async function seedFinding(deps: Deps, upTo: "Candidate" | "Ready" = "Ready"): Promise<Seeded> {
  const catalogue = exampleCatalogue();
  const entry = entryOf(catalogue);
  const host = entry.allowedHosts[0] ?? "";
  const startUrl = `https://${host}${entry.startRoute}`;
  const candidate = await recordCandidate(deps, {
    idempotencyKey: "candidate:obs-1:0",
    actorId: "discovery-worker",
    role: "discovery",
    correlationId: "corr-seed",
    reason: "page-error signal from observation obs-1",
    evidenceRefs: ["observation:obs-1"],
  });
  if (candidate.kind !== "committed") throw new Error("expected committed candidate");
  const findingId = candidate.finding.id;
  await deps.observations.record({
    id: "obs-1",
    selectionId: "sel-1",
    entryId: entry.id,
    viewport: "desktop",
    browser: "chromium",
    catalogueVersion: catalogue.version,
    startUrl,
    outcome: "completed",
    startedAt: "2026-01-01T00:00:00.000Z",
    finishedAt: "2026-01-01T00:00:01.000Z",
    environment: { browserName: "chromium", browserVersion: "0.0.0", viewport: { width: 1280, height: 800 }, locale: "en-GB" },
    evidence: { console: [], pageErrors: [{ message: PAGE_ERROR, truncated: false }], failedRequests: [], blockedRequests: [] },
    artefacts: [],
    redactions: 0,
    dropped: { console: 0, pageErrors: 0, failedRequests: 0, blockedRequests: 0, screenshots: 0 },
    correlationId: "corr-seed",
  });
  await deps.signals.record({
    findingId,
    observationId: "obs-1",
    entryId: entry.id,
    viewport: "desktop",
    browser: "chromium",
    category: "page-error",
    message: PAGE_ERROR,
    url: startUrl,
    recordedAt: "2026-01-01T00:00:00.000Z",
  });
  if (upTo === "Ready") {
    for (const [index, to] of (["Triaging", "Ready"] as const).entries()) {
      const moved = await transitionFinding(deps, {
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
  }
  return { findingId, catalogue, entryId: entry.id, startUrl };
}

function readyWorkspace(deps: Deps, extra: Record<string, string> = {}): void {
  deps.workspaces.setFiles({
    [SOURCE_PATH]: ORIGINAL_SOURCE,
    [TEST_PATH]: ORIGINAL_TEST,
    [HELPER_PATH]: HELPER_TEXT,
    ...extra,
  });
}

function command(seed: Seeded, overrides: Partial<FixFindingCommand> = {}): FixFindingCommand {
  return {
    findingId: seed.findingId,
    actorId: "fixer-worker",
    correlationId: "corr-fix",
    catalogue: seed.catalogue,
    workspace: WORKSPACE,
    contextPaths: [SOURCE_PATH, HELPER_PATH],
    model: { modelId: MODEL_ID, pricing: PRICING, spendLimit: { limitUsd: 100, windowHours: 24 } },
    leaseTtlSeconds: 600,
    journeyTimeoutMs: 5_000,
    ...overrides,
  };
}

async function runHappy(deps: Deps, seed: Seeded): Promise<FixFindingOutcome> {
  readyWorkspace(deps);
  deps.models.queue(completed(proposal()));
  deps.workspaces.queueCheck(check(1));
  deps.workspaces.queueCheck(check(0));
  return fixFinding(deps, command(seed));
}

async function expectBlocked(deps: Deps, seed: Seeded, outcome: FixFindingOutcome, reason: string): Promise<void> {
  expect(outcome).toEqual({ kind: "blocked", reason });
  await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "Blocked" });
  const blocked = deps.store.allEvents().filter((e) => e.findingId === seed.findingId && e.toState === "Blocked");
  expect(blocked).toHaveLength(1);
  expect(blocked[0]).toMatchObject({ role: "fixer", actorId: "fixer-worker", reason });
  await expect(deps.store.outcomeFor(`fix:${seed.findingId}:blocked`)).resolves.toMatchObject({ kind: "committed" });
  expect(deps.pullRequests.opened).toHaveLength(0);
}

async function expectCleanup(deps: Deps, seed: Seeded): Promise<void> {
  await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();
  for (const workspace of deps.workspaces.created) expect(workspace.disposed).toBe(true);
}

describe("req-024 fix-run: AC-1 a reproduced finding gets one pull request", () => {
  it("req-024 AC-1 the outcome is pr-open, the finding is PrOpen with pr:{url}, one pull request is on fix/{findingId}, and the lease is free", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);

    const outcome = await runHappy(deps, seed);

    const branch = fixBranchName(seed.findingId);
    expect(branch).toBe(`fix/${seed.findingId}`);
    expect(outcome.kind).toBe("pr-open");
    if (outcome.kind !== "pr-open") return;
    expect(outcome.reused).toBe(false);
    expect(outcome.pullRequest.number).toBe(1);
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "PrOpen" });
    const events = deps.store.allEvents().filter((e) => e.findingId === seed.findingId);
    const prOpen = events.find((e) => e.toState === "PrOpen");
    expect(prOpen).toMatchObject({ role: "fixer", actorId: "fixer-worker", evidenceRefs: [`pr:${outcome.pullRequest.url}`] });
    expect(events.find((e) => e.toState === "InProgress")).toMatchObject({ role: "fixer", fromState: "Ready" });
    await expect(deps.store.outcomeFor(`fix:${seed.findingId}:start`)).resolves.toMatchObject({ kind: "committed" });
    expect(deps.pullRequests.opened).toHaveLength(1);
    expect(deps.pullRequests.byBranch(branch)).toMatchObject({ number: 1, url: outcome.pullRequest.url });
    await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();
  });

  it("req-024 the workspace is prepared from the spec, writes test then source, checks twice, commits and pushes Fix {findingId}", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);

    await runHappy(deps, seed);

    expect(deps.workspaces.prepared).toEqual([WORKSPACE]);
    expect(deps.workspaces.created).toHaveLength(1);
    const workspace = deps.workspaces.created[0];
    expect(workspace?.writes).toEqual([
      { path: TEST_PATH, text: NEW_TEST },
      { path: SOURCE_PATH, text: NEW_SOURCE },
    ]);
    expect(workspace?.checks).toBe(2);
    expect(workspace?.pushes).toEqual([{ branch: `fix/${seed.findingId}`, message: `Fix ${seed.findingId}` }]);
    expect(workspace?.disposed).toBe(true);
  });

  it("req-024 the pull request has the base branch and the renderPullRequest title and body", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);

    await runHappy(deps, seed);

    const observations = await deps.observations.recent(10);
    const reproduction = observations.find((o) => o.id !== "obs-1");
    if (reproduction === undefined) throw new Error("expected a reproduction observation");
    const expected = renderPullRequest({
      findingId: seed.findingId,
      entryId: seed.entryId,
      category: "page-error",
      route: normaliseRoute(seed.startUrl),
      observationIds: ["obs-1", reproduction.id],
      diagnosis: "price is read from an undefined price object",
      sourcePath: SOURCE_PATH,
      testPath: TEST_PATH,
      changedLines: countChangedLines(ORIGINAL_SOURCE, NEW_SOURCE) + countChangedLines(ORIGINAL_TEST, NEW_TEST),
      checkCommand: WORKSPACE.checkCommand,
      before: { exitCode: 1, timedOut: false },
      after: { exitCode: 0, timedOut: false },
      risk: "low, one expression changes",
      uncertainty: "the missing price may need a product decision",
      confidence: 0.6,
    });
    expect(deps.pullRequests.opened).toHaveLength(1);
    expect(deps.pullRequests.opened[0]).toMatchObject({
      branch: `fix/${seed.findingId}`,
      base: "main",
      title: expected.title,
      body: expected.body,
    });
  });

  it("req-024 the journey reruns on the observation entry, viewport, browser, start URL and the command timeout, and the reproduction is stored", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);

    await runHappy(deps, seed);

    expect(deps.journeys.requests).toHaveLength(1);
    expect(deps.journeys.requests[0]).toMatchObject({
      entry: { id: seed.entryId },
      viewport: "desktop",
      browser: "chromium",
      startUrl: seed.startUrl,
      timeoutMs: 5_000,
    });
    const stored = await deps.observations.recent(10);
    expect(stored).toHaveLength(2);
    const reproduction = stored.find((o) => o.id !== "obs-1");
    expect(reproduction).toMatchObject({ entryId: seed.entryId, viewport: "desktop", browser: "chromium", startUrl: seed.startUrl });
    expect(reproduction?.evidence.pageErrors[0]?.message).toBe(PAGE_ERROR);
  });

  it("req-024 the model is called once with the fixer role, the signal, and each context file under a --- {path} line", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);

    await runHappy(deps, seed);

    expect(deps.models.requests).toHaveLength(1);
    const untrusted = deps.models.requests[0]?.untrusted ?? "";
    expect(untrusted).toContain(PAGE_ERROR);
    expect(untrusted).toContain(`--- ${SOURCE_PATH}\n${ORIGINAL_SOURCE}`);
    expect(untrusted).toContain(`--- ${HELPER_PATH}\n${HELPER_TEXT}`);
    const calls = await deps.modelCalls.forCorrelation("corr-fix");
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ promptId: FIX_PROPOSAL_PROMPT.id, role: "fixer", actorId: "fixer-worker", modelId: MODEL_ID, outcome: "accepted" });
  });

  it("req-024 the workspace is disposed and the lease released after success", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);

    await runHappy(deps, seed);

    await expectCleanup(deps, seed);
    expect(deps.workspaces.created).toHaveLength(1);
  });
});

describe("req-024 fix-run: AC-2 each failure blocks with a reason", () => {
  it("req-024 AC-2 no reproduction blocks with not-reproduced before any workspace or model call", async () => {
    const deps = makeDeps(false);
    const seed = await seedFinding(deps);
    readyWorkspace(deps);

    const outcome = await fixFinding(deps, command(seed));

    await expectBlocked(deps, seed, outcome, "not-reproduced");
    expect(deps.workspaces.prepared).toHaveLength(0);
    expect(deps.models.requests).toHaveLength(0);
    await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();
  });

  it("req-024 a journey that raises a different signal does not reproduce the finding", async () => {
    const base = fakeDependencies();
    const deps = { ...base, journeys: new FakeJourneyRunner((r) => journey(r.startUrl, ["RangeError: something else"])) };
    const seed = await seedFinding(deps);
    readyWorkspace(deps);

    const outcome = await fixFinding(deps, command(seed));

    await expectBlocked(deps, seed, outcome, "not-reproduced");
  });

  it("req-024 the reproduction signal shares the stored dedup basis", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    const stored = await deps.signals.get(seed.findingId);
    if (stored === undefined) throw new Error("expected signal");
    const basis = dedupBasis(seed.entryId, normaliseSignal(stored));

    const outcome = await runHappy(deps, seed);

    expect(basis).toContain(seed.entryId);
    expect(outcome.kind).toBe("pr-open");
  });

  it("req-024 AC-2 a refused proposal blocks with model-refused", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.models.queue(completed(proposal({ refused: true })));

    const outcome = await fixFinding(deps, command(seed));

    await expectBlocked(deps, seed, outcome, "model-refused");
    expect(deps.workspaces.created[0]?.writes).toEqual([]);
    await expectCleanup(deps, seed);
  });

  it("req-024 an overconfident proposal blocks with model-rejected", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.models.queue(completed(proposal({ confidence: 0.95 })));

    const outcome = await fixFinding(deps, command(seed));

    await expectBlocked(deps, seed, outcome, "model-rejected");
    await expectCleanup(deps, seed);
  });

  it("req-024 a provider failure blocks with model-failed", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.models.queue({ kind: "failed", category: "auth", detail: "bad key" });

    const outcome = await fixFinding(deps, command(seed));

    await expectBlocked(deps, seed, outcome, "model-failed");
    await expectCleanup(deps, seed);
  });

  it("req-024 AC-2 a proposal for .github/x.yml blocks with policy-blocked-path and writes nothing", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps, { ".github/x.yml": "on: push\n" });
    deps.models.queue(completed(proposal({ sourcePath: ".github/x.yml", sourceContent: "on: pull_request\n" })));

    const outcome = await fixFinding(deps, command(seed));

    await expectBlocked(deps, seed, outcome, "policy-blocked-path");
    expect(deps.workspaces.created[0]?.writes).toEqual([]);
    expect(deps.workspaces.created[0]?.checks).toBe(0);
    await expectCleanup(deps, seed);
  });

  it("req-024 the reason carries the first problem code", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.models.queue(completed(proposal({ sourcePath: "../escape.ts" })));

    const outcome = await fixFinding(deps, command(seed));

    await expectBlocked(deps, seed, outcome, "policy-bad-path");
  });

  it("req-024 AC-2 a test that passes without the fix blocks with proof-test-passes-without-fix", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.models.queue(completed(proposal()));
    deps.workspaces.queueCheck(check(0));
    deps.workspaces.queueCheck(check(0));

    const outcome = await fixFinding(deps, command(seed));

    await expectBlocked(deps, seed, outcome, "proof-test-passes-without-fix");
    expect(deps.workspaces.created[0]?.checks).toBe(2);
    expect(deps.workspaces.created[0]?.pushes).toEqual([]);
    await expectCleanup(deps, seed);
  });

  it("req-024 a test that still fails with the fix blocks with proof-test-fails-with-fix", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.models.queue(completed(proposal()));
    deps.workspaces.queueCheck(check(1));
    deps.workspaces.queueCheck(check(1));

    const outcome = await fixFinding(deps, command(seed));

    await expectBlocked(deps, seed, outcome, "proof-test-fails-with-fix");
    expect(deps.workspaces.created[0]?.pushes).toEqual([]);
    await expectCleanup(deps, seed);
  });
});

describe("req-024 fix-run: AC-3 a retry opens no second pull request", () => {
  it("req-024 AC-3 a host that fails at open gives error at stage host with InProgress, then a retry reuses the open pull request without a model call", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    deps.pullRequests.failNext("open");

    const first = await runHappy(deps, seed);

    expect(first.kind).toBe("error");
    if (first.kind !== "error") return;
    expect(first.stage).toBe("host");
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "InProgress" });
    expect(deps.workspaces.created[0]?.pushes).toHaveLength(1);
    await expectCleanup(deps, seed);
    expect(deps.models.requests).toHaveLength(1);

    const existing = deps.pullRequests.seed(fixBranchName(seed.findingId));
    const second = await fixFinding(deps, command(seed));

    expect(second).toEqual({ kind: "pr-open", pullRequest: existing, reused: true });
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "PrOpen" });
    const prOpen = deps.store.allEvents().find((e) => e.findingId === seed.findingId && e.toState === "PrOpen");
    expect(prOpen).toMatchObject({ role: "fixer", evidenceRefs: [`pr:${existing.url}`] });
    expect(deps.models.requests).toHaveLength(1);
    expect(deps.workspaces.created).toHaveLength(1);
    expect(deps.journeys.requests).toHaveLength(1);
    expect(deps.pullRequests.opened).toHaveLength(0);
    await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();
  });

  it("req-024 an open pull request on the branch is reused from Ready with no journey, model call, or workspace", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    const existing = deps.pullRequests.seed(fixBranchName(seed.findingId));

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome).toEqual({ kind: "pr-open", pullRequest: existing, reused: true });
    expect(deps.pullRequests.findOpenCalls).toEqual([`fix/${seed.findingId}`]);
    expect(deps.journeys.requests).toHaveLength(0);
    expect(deps.models.requests).toHaveLength(0);
    expect(deps.workspaces.prepared).toHaveLength(0);
    await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();
  });

  it("req-024 an InProgress finding continues without a second start transition", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    deps.pullRequests.failNext("open");
    await runHappy(deps, seed);

    await runHappy(deps, seed);

    const starts = deps.store.allEvents().filter((e) => e.findingId === seed.findingId && e.toState === "InProgress");
    expect(starts).toHaveLength(1);
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "PrOpen" });
  });
});

describe("req-024 fix-run: errors, guards, and cleanup", () => {
  it("req-024 a workspace that fails to prepare gives error at stage workspace, leaves InProgress, and frees the lease", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.workspaces.failNext("prepare");

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome.kind).toBe("error");
    if (outcome.kind !== "error") return;
    expect(outcome.stage).toBe("workspace");
    expect(typeof outcome.detail).toBe("string");
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "InProgress" });
    expect(deps.models.requests).toHaveLength(0);
    await expectCleanup(deps, seed);
  });

  it("req-024 a host that fails at findOpen gives error at stage host before any journey", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    deps.pullRequests.failNext("findOpen");

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome).toMatchObject({ kind: "error", stage: "host" });
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "InProgress" });
    expect(deps.journeys.requests).toHaveLength(0);
    await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();
  });

  it("req-024 a throwing workspace check disposes the workspace and frees the lease", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.models.queue(completed(proposal()));
    deps.workspaces.failNext("runCheck");

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome).toMatchObject({ kind: "error", stage: "workspace" });
    await expectCleanup(deps, seed);
    expect(deps.workspaces.created).toHaveLength(1);
  });

  it.each([
    ["finding id", { findingId: "  " }],
    ["actor id", { actorId: "" }],
    ["correlation id", { correlationId: " " }],
  ] as const)("req-024 a blank %s gives invalid-command", async (_name, overrides) => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);

    const outcome = await fixFinding(deps, command(seed, overrides));

    expect(outcome.kind).toBe("invalid-command");
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "Ready" });
    expect(deps.workspaces.prepared).toHaveLength(0);
  });

  it("req-024 a missing finding gives not-found", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);

    const outcome = await fixFinding(deps, command(seed, { findingId: "finding-missing" }));

    expect(outcome).toEqual({ kind: "not-found" });
  });

  it("req-024 a lease held by another actor gives lease-held and changes nothing", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    const lease = await acquireLease(deps, { findingId: seed.findingId, holder: "other-worker", ttlSeconds: 600 });
    expect(lease.kind).toBe("acquired");

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome).toEqual({ kind: "lease-held", holder: "other-worker" });
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "Ready" });
    await expect(deps.leases.get(seed.findingId)).resolves.toMatchObject({ holder: "other-worker" });
    expect(deps.workspaces.prepared).toHaveLength(0);
    expect(deps.pullRequests.findOpenCalls).toHaveLength(0);
  });

  it("req-024 a finding that is not Ready or InProgress gives not-ready and frees the lease", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps, "Candidate");

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome).toEqual({ kind: "not-ready", state: "Candidate" });
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "Candidate" });
    await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();
    expect(deps.pullRequests.findOpenCalls).toHaveLength(0);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function nthCallOf<A extends unknown[], R>(original: (...args: A) => R, failAt: number, failure: () => R) {
  let calls = 0;
  return (...args: A): R => {
    calls += 1;
    return calls === failAt ? failure() : original(...args);
  };
}

describe("req-024 fix-run: exact details, stages, and vanishing state", () => {
  it("req-024 a blank id gives the exact invalid-command detail", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);

    const outcome = await fixFinding(deps, command(seed, { actorId: " " }));

    expect(outcome).toEqual({ kind: "invalid-command", detail: "findingId, actorId and correlationId must be non-empty" });
  });

  it("req-024 a lease that cannot be acquired throws and leaves the finding Ready", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);

    await expect(fixFinding(deps, command(seed, { leaseTtlSeconds: 0 }))).rejects.toThrow("fix: lease not acquired: rejected");
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "Ready" });
  });

  it("req-024 an unexpected error before any workspace is prepared propagates and frees the lease", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    vi.spyOn(deps.signals, "get").mockRejectedValue(new Error("signals down"));

    await expect(fixFinding(deps, command(seed))).rejects.toThrow("signals down");

    await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();
  });

  it("req-024 a finding that vanishes after the lease gives not-found and frees the lease", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    const original = deps.store.get.bind(deps.store);
    vi.spyOn(deps.store, "get").mockImplementation(nthCallOf(original, 3, async () => undefined));

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome).toEqual({ kind: "not-found" });
    await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();
  });

  it("req-024 a finding that vanishes before the start transition throws naming the finding", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    const original = deps.store.get.bind(deps.store);
    vi.spyOn(deps.store, "get").mockImplementation(nthCallOf(original, 4, async () => undefined));

    await expect(fixFinding(deps, command(seed))).rejects.toThrow(`fix: finding vanished: ${seed.findingId}`);
    await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();
  });

  it("req-024 a transition that does not commit throws naming the target state and outcome", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    const original = deps.store.get.bind(deps.store);
    vi.spyOn(deps.store, "get").mockImplementation(
      nthCallOf(original, 4, async () => {
        const current = await original(seed.findingId);
        return current === undefined ? undefined : { ...current, version: current.version + 5 };
      }),
    );

    await expect(fixFinding(deps, command(seed))).rejects.toThrow(/^fix: transition to InProgress failed: \w/);
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "Ready" });
  });

  it("req-024 the start and blocked transitions carry no evidence references", async () => {
    const deps = makeDeps(false);
    const seed = await seedFinding(deps);
    readyWorkspace(deps);

    await fixFinding(deps, command(seed));

    const events = deps.store.allEvents().filter((e) => e.findingId === seed.findingId);
    expect(events.find((e) => e.toState === "InProgress")?.evidenceRefs).toEqual([]);
    expect(events.find((e) => e.toState === "Blocked")?.evidenceRefs).toEqual([]);
  });

  it("req-024 a finding with no stored signal blocks with not-reproduced", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    vi.spyOn(deps.signals, "get").mockResolvedValue(undefined);

    const outcome = await fixFinding(deps, command(seed));

    await expectBlocked(deps, seed, outcome, "not-reproduced");
    expect(deps.journeys.requests).toHaveLength(0);
  });

  it("req-024 a signal whose observation is missing blocks with not-reproduced", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    vi.spyOn(deps.observations, "get").mockResolvedValue(undefined);

    const outcome = await fixFinding(deps, command(seed));

    await expectBlocked(deps, seed, outcome, "not-reproduced");
    expect(deps.journeys.requests).toHaveLength(0);
  });

  it("req-024 a catalogue without the observation entry blocks with not-reproduced", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    const entry = entryOf(seed.catalogue);
    const catalogue = { ...seed.catalogue, entries: [{ ...entry, id: `${entry.id}-other` }] };

    const outcome = await fixFinding(deps, command(seed, { catalogue }));

    await expectBlocked(deps, seed, outcome, "not-reproduced");
    expect(deps.journeys.requests).toHaveLength(0);
  });

  it("req-024 a reproduction journey that cannot be recorded gives invalid-command with the detail", async () => {
    const base = fakeDependencies();
    const bad = (startUrl: string): RawJourney => ({ ...journey(startUrl, [PAGE_ERROR]), finishedAt: "2025-01-01T00:00:00.000Z" });
    const deps = { ...base, journeys: new FakeJourneyRunner((r) => bad(r.startUrl)) };
    const seed = await seedFinding(deps);
    readyWorkspace(deps);

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome).toEqual({ kind: "invalid-command", detail: "finishedAt must not be before startedAt" });
    expect(deps.workspaces.prepared).toHaveLength(0);
    await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();
  });

  it("req-024 an invalid model config gives invalid-command with the detail and writes nothing", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);

    const outcome = await fixFinding(deps, command(seed, { model: { modelId: "", pricing: PRICING, spendLimit: { limitUsd: 100, windowHours: 24 } } }));

    expect(outcome).toEqual({ kind: "invalid-command", detail: "actorId, correlationId and config.modelId must be non-empty" });
    expect(deps.workspaces.created[0]?.writes).toEqual([]);
    await expectCleanup(deps, seed);
  });

  it("req-024 a context path missing from the workspace is left out of the model input", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.models.queue(completed(proposal()));
    deps.workspaces.queueCheck(check(1));
    deps.workspaces.queueCheck(check(0));

    await fixFinding(deps, command(seed, { contextPaths: ["src/missing.ts", HELPER_PATH] }));

    const untrusted = deps.models.requests[0]?.untrusted ?? "";
    expect(untrusted).not.toContain("src/missing.ts");
    expect(untrusted).toContain(`--- ${HELPER_PATH}\n${HELPER_TEXT}`);
  });

  it.each([
    ["a context file read", 1],
    ["the source read", 3],
    ["the test read", 4],
  ] as const)("req-024 a workspace that fails on %s gives error at stage workspace", async (_name, failAt) => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.models.queue(completed(proposal()));
    const original = (workspace: FakeFixWorkspace, path: string): Promise<string | undefined> => FakeFixWorkspace.prototype.read.call(workspace, path);
    let calls = 0;
    vi.spyOn(FakeFixWorkspace.prototype, "read").mockImplementation(async function (this: FakeFixWorkspace, path: string) {
      calls += 1;
      if (calls === failAt) throw new Error("read failed");
      return original(this, path);
    });

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome).toEqual({ kind: "error", stage: "workspace", detail: "read failed" });
    await expectCleanup(deps, seed);
  });

  it("req-024 a workspace whose second check throws gives error at stage workspace", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.models.queue(completed(proposal()));
    let calls = 0;
    vi.spyOn(FakeFixWorkspace.prototype, "runCheck").mockImplementation(async () => {
      calls += 1;
      if (calls === 2) throw new Error("second check failed");
      return check(1);
    });

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome).toEqual({ kind: "error", stage: "workspace", detail: "second check failed" });
    expect(deps.workspaces.created[0]?.pushes).toEqual([]);
    await expectCleanup(deps, seed);
  });

  it("req-024 a workspace that fails to commit and push gives error at stage workspace with no pull request", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    deps.models.queue(completed(proposal()));
    deps.workspaces.queueCheck(check(1));
    deps.workspaces.queueCheck(check(0));
    vi.spyOn(FakeFixWorkspace.prototype, "commitAndPush").mockRejectedValue(new Error("push failed"));

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome).toEqual({ kind: "error", stage: "workspace", detail: "push failed" });
    expect(deps.pullRequests.opened).toHaveLength(0);
    await expectCleanup(deps, seed);
  });

  it("req-024 changed lines count only differing lines of a multi-line source and a new test file", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    const multi = "const a = 1;\nconst b = 2;\nconst c = 3;\nexport const price = (item) => item.price.amount;\n";
    const fixed = "const a = 1;\nconst b = 2;\nconst c = 3;\nexport const price = (item) => item.price?.amount ?? 0;\n";
    deps.workspaces.setFiles({ [SOURCE_PATH]: multi, [HELPER_PATH]: HELPER_TEXT });
    deps.models.queue(completed(proposal({ sourceContent: fixed })));
    deps.workspaces.queueCheck(check(1));
    deps.workspaces.queueCheck(check(0));

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome.kind).toBe("pr-open");
    const reproduction = (await deps.observations.recent(10)).find((o) => o.id !== "obs-1");
    const expected = renderPullRequest({
      findingId: seed.findingId,
      entryId: seed.entryId,
      category: "page-error",
      route: normaliseRoute(seed.startUrl),
      observationIds: ["obs-1", reproduction?.id ?? ""],
      diagnosis: "price is read from an undefined price object",
      sourcePath: SOURCE_PATH,
      testPath: TEST_PATH,
      changedLines: countChangedLines(multi, fixed) + countChangedLines("", NEW_TEST),
      checkCommand: WORKSPACE.checkCommand,
      before: { exitCode: 1, timedOut: false },
      after: { exitCode: 0, timedOut: false },
      risk: "low, one expression changes",
      uncertainty: "the missing price may need a product decision",
      confidence: 0.6,
    });
    expect(countChangedLines(multi, fixed)).toBe(2);
    expect(deps.pullRequests.opened[0]).toMatchObject({ title: expected.title, body: expected.body });
  });
});

describe("req-036 fix-run: a spend denial leaves the finding for a retry", () => {
  it("req-036 a spend limit already reached gives spend-limited, keeps InProgress with no Blocked event, and frees the lease", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    const limit = { limitUsd: 0.000001, windowHours: 24 };
    await deps.modelCalls.record({
      id: "spent-1", promptId: "p", promptVersion: "1", provider: "scripted", modelId: MODEL_ID,
      actorId: "fixer-worker", role: "fixer", correlationId: "corr-old", startedAt: deps.clock.now(),
      latencyMs: 0, inputDigest: "", redactions: 0, inputTokens: 0, outputTokens: 0,
      estimatedCostUsd: 0.000001, outcome: "accepted", reason: null, failureCategory: null, output: null,
    });

    const outcome = await fixFinding(deps, command(seed, { model: { modelId: MODEL_ID, pricing: PRICING, spendLimit: limit } }));

    expect(outcome).toEqual({ kind: "spend-limited" });
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "InProgress" });
    expect(deps.store.allEvents().filter((e) => e.toState === "Blocked")).toEqual([]);
    expect(deps.models.requests).toHaveLength(0);
    expect(deps.workspaces.created[0]?.writes).toEqual([]);
    await expectCleanup(deps, seed);
  });
});

describe("req-041 transient-model-failures", () => {
  it("req-041 TRANSIENT_MODEL_FAILURES lists the four transient categories and is frozen", () => {
    expect(TRANSIENT_MODEL_FAILURES).toEqual(["timeout", "rate-limited", "provider-error", "network"]);
    expect(Object.isFrozen(TRANSIENT_MODEL_FAILURES)).toBe(true);
  });

  it("req-041 AC-1 a timeout gives model-unavailable, keeps InProgress with no event past it, frees the lease, and stores one failed call", async () => {
    const deps = makeDeps();
    const seed = await seedFinding(deps);
    readyWorkspace(deps);
    const eventsBefore = deps.store.allEvents().length;
    deps.models.queue({ kind: "failed", category: "timeout", detail: "no answer in time" });

    const outcome = await fixFinding(deps, command(seed));

    expect(outcome).toEqual({ kind: "model-unavailable", category: "timeout" });
    await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "InProgress" });
    const added = deps.store.allEvents().slice(eventsBefore);
    expect(added.map((e) => e.toState)).toEqual(["InProgress"]);
    const calls = await deps.modelCalls.forCorrelation(command(seed).correlationId);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ outcome: "failed", failureCategory: "timeout" });
    expect(deps.pullRequests.opened).toHaveLength(0);
    await expectCleanup(deps, seed);
  });

  it.each(["rate-limited", "provider-error", "network"] as const)(
    "req-041 AC-2 a %s failure gives model-unavailable, and a later run opens a pull request",
    async (category) => {
      const deps = makeDeps();
      const seed = await seedFinding(deps);
      readyWorkspace(deps);
      deps.models.queue({ kind: "failed", category, detail: "try later" });

      const first = await fixFinding(deps, command(seed));

      expect(first).toEqual({ kind: "model-unavailable", category });
      await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "InProgress" });
      await expect(deps.leases.get(seed.findingId)).resolves.toBeUndefined();

      deps.models.queue(completed(proposal()));
      deps.workspaces.queueCheck(check(1));
      deps.workspaces.queueCheck(check(0));
      const second = await fixFinding(deps, command(seed, { correlationId: "corr-retry" }));

      expect(second).toMatchObject({ kind: "pr-open", reused: false });
      expect(deps.pullRequests.opened).toHaveLength(1);
      expect(deps.store.allEvents().filter((e) => e.toState === "Blocked")).toEqual([]);
    },
  );

  it.each(["auth", "invalid-request", "refusal", "truncated"] as const)(
    "req-041 AC-3 a %s failure still blocks with model-failed",
    async (category) => {
      const deps = makeDeps();
      const seed = await seedFinding(deps);
      readyWorkspace(deps);
      deps.models.queue({ kind: "failed", category, detail: "no" });

      const outcome = await fixFinding(deps, command(seed));

      await expectBlocked(deps, seed, outcome, "model-failed");
      await expectCleanup(deps, seed);
    },
  );
});
