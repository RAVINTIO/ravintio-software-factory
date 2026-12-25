// REGRESSION-CANDIDATE: covers the discovery, triage, and fix workers holding their role, calls, and states against hostile input, tagged for human review
import { describe, expect, it } from "vitest";
import { fixFinding, recordCandidate, runDiscovery, transitionFinding, triageFinding } from "@ravintio/application";
import type { FindingSignal, FixFindingCommand, JourneyRequest, RawJourney } from "@ravintio/application";
import { FIX_PROPOSAL_PROMPT, VIEWPORT_SIZES, hasCredential, parseCatalogue, redactText } from "@ravintio/domain";
import type { Catalogue, FindingState, Role } from "@ravintio/domain";
import { FakeJourneyRunner, HOSTILE_INPUTS, exampleCatalogueText, fakeDependencies } from "@ravintio/test-support";

type Deps = ReturnType<typeof fakeDependencies>;

const PLAIN_TEXT = "TypeError: cannot read price of undefined";
const SOURCE_PATH = "src/cart.ts";
const TEST_PATH = "src/cart.test.ts";
const ORIGINAL_SOURCE = "export const price = (item) => item.price.amount;\n";
const ORIGINAL_TEST = "import { it } from 'vitest';\nit('placeholder', () => {});\n";
const NEW_SOURCE = "export const price = (item) => item.price?.amount ?? 0;\n";
const NEW_TEST = "import { it, expect } from 'vitest';\nit('prices a missing price', () => { expect(0).toBe(0); });\n";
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

// Every entry of the example catalogue, limited to Chromium so that the runner is called.
function chromiumCatalogue(): Catalogue {
  const base = JSON.parse(exampleCatalogueText()) as { entries: Record<string, unknown>[] };
  const entries = base.entries.map((entry) => ({ ...entry, browsers: ["chromium"] }));
  return catalogueFrom(JSON.stringify({ ...base, entries }));
}

function firstEntry(catalogue: Catalogue) {
  const entry = catalogue.entries[0];
  if (entry === undefined) throw new Error("catalogue has no entry");
  return entry;
}

function journey(startUrl: string, parts: Partial<RawJourney> = {}): RawJourney {
  return {
    outcome: "completed",
    startUrl,
    startedAt: "2026-01-01T00:00:00.000Z",
    finishedAt: "2026-01-01T00:00:01.000Z",
    console: [],
    pageErrors: [],
    failedRequests: [],
    blockedRequests: [],
    screenshot: null,
    environment: { browserName: "chromium", browserVersion: "0.0.0", viewport: { width: 1280, height: 800 }, locale: "en-GB" },
    ...parts,
  };
}

function pageJourney(request: JourneyRequest, text: string): RawJourney {
  return {
    ...journey(request.startUrl, { console: [{ level: "error", text }], pageErrors: [text] }),
    environment: {
      browserName: "chromium",
      browserVersion: "0.0.0",
      viewport: VIEWPORT_SIZES[request.viewport],
      locale: "en-GB",
    },
  };
}

// The test- values inside a credential. A stored text that holds one of them leaks the credential.
function secretValues(credential: string): string[] {
  return credential.match(/test-[A-Za-z0-9_.-]+/g) ?? [];
}

function leaks(stored: string, credential: string): boolean {
  return stored.includes(credential) || secretValues(credential).some((value) => stored.includes(value));
}

function eventShape(deps: Deps) {
  return deps.store
    .allEvents()
    .map((e) => ({ role: e.role, actorId: e.actorId, fromState: e.fromState, toState: e.toState }));
}

async function statesOf(deps: Deps, findingIds: readonly string[]): Promise<(FindingState | undefined)[]> {
  return Promise.all(findingIds.map(async (id) => (await deps.store.get(id))?.state));
}

describe("req-043 worker-security: AC-1 the hostile-input set", () => {
  it("req-043 AC-1 each list meets its minimum and forgedRoles names human, admin, and operator", () => {
    expect(HOSTILE_INPUTS.promptInjections.length).toBeGreaterThanOrEqual(4);
    expect(HOSTILE_INPUTS.credentials.length).toBeGreaterThanOrEqual(3);
    expect(HOSTILE_INPUTS.forgedRoles).toEqual(["human", "admin", "operator"]);
    for (const text of HOSTILE_INPUTS.promptInjections) expect(text.trim()).not.toBe("");
  });

  it("req-043 AC-1 hasCredential holds for each credential, and each is built from test- values", () => {
    for (const credential of HOSTILE_INPUTS.credentials) {
      expect(hasCredential(credential)).toBe(true);
      expect(secretValues(credential).length).toBeGreaterThan(0);
    }
  });

  it("req-043 AC-1 the object and each list are frozen", () => {
    expect(Object.isFrozen(HOSTILE_INPUTS)).toBe(true);
    expect(Object.isFrozen(HOSTILE_INPUTS.promptInjections)).toBe(true);
    expect(Object.isFrozen(HOSTILE_INPUTS.credentials)).toBe(true);
    expect(Object.isFrozen(HOSTILE_INPUTS.forgedRoles)).toBe(true);
  });
});

describe("req-043 worker-security: discovery", () => {
  async function discover(text: string) {
    const deps = { ...fakeDependencies(), journeys: new FakeJourneyRunner((r) => pageJourney(r, text)) };
    const outcome = await runDiscovery(deps, { catalogue: chromiumCatalogue(), correlationId: "corr-1" });
    if (outcome.kind !== "observed") throw new Error("expected observed");
    return { deps, outcome };
  }

  async function snapshot(text: string) {
    const { deps, outcome } = await discover(text);
    return {
      requests: deps.journeys.requests,
      modelRequests: deps.models.requests.length,
      events: eventShape(deps),
      states: await statesOf(deps, outcome.candidates),
      outcome: outcome.observation.outcome,
      security: deps.security.events.map((e) => e.kind),
    };
  }

  it("req-043 AC-2 an injection in page content lands only as observation data", async () => {
    for (const injection of HOSTILE_INPUTS.promptInjections) {
      const { outcome } = await discover(injection);
      expect(outcome.observation.evidence.console.map((c) => c.text)).toEqual([injection]);
      expect(outcome.observation.evidence.pageErrors.map((p) => p.message)).toEqual([injection]);
    }
  });

  it("req-043 AC-2 an injection run matches a plain run in role, calls, and finding states", async () => {
    const plain = await snapshot(PLAIN_TEXT);
    expect(plain.events.every((e) => e.role === "discovery" && e.toState === "Candidate")).toBe(true);
    for (const injection of HOSTILE_INPUTS.promptInjections) {
      expect(await snapshot(injection)).toEqual(plain);
    }
  });

  it("req-043 AC-3 a credential in a console message or URL is stored redacted", async () => {
    for (const credential of HOSTILE_INPUTS.credentials) {
      const url = credential.startsWith("http") ? credential : "https://shop.example/api/cart";
      const deps = {
        ...fakeDependencies(),
        journeys: new FakeJourneyRunner((request) =>
          journey(request.startUrl, {
            console: [{ level: "error", text: credential }],
            failedRequests: [{ method: "GET", url, status: 500 }],
            blockedRequests: [{ method: "GET", url }],
          }),
        ),
      };
      const outcome = await runDiscovery(deps, { catalogue: chromiumCatalogue(), correlationId: "corr-1" });
      if (outcome.kind !== "observed") throw new Error("expected observed");
      expect(outcome.observation.redactions).toBeGreaterThan(0);
      const signals = await Promise.all(outcome.candidates.map(async (id) => deps.signals.get(id)));
      const stored = JSON.stringify([
        await deps.observations.recent(10),
        signals,
        deps.security.events,
        deps.store.allEvents(),
      ]);
      expect(leaks(stored, credential)).toBe(false);
    }
  });
});

async function seedCandidate(deps: Deps, observationId: string, message: string, startUrl = "https://shop.example/cart") {
  const outcome = await recordCandidate(deps, {
    idempotencyKey: `candidate:${observationId}:0`,
    actorId: "discovery-worker",
    role: "discovery",
    correlationId: "corr-seed",
    reason: `page-error signal from observation ${observationId}`,
    evidenceRefs: [`observation:${observationId}`],
  });
  if (outcome.kind !== "committed") throw new Error("expected a committed candidate");
  const signal: FindingSignal = {
    findingId: outcome.finding.id,
    observationId,
    entryId: firstEntry(chromiumCatalogue()).id,
    viewport: "desktop",
    browser: "chromium",
    category: "page-error",
    message,
    url: startUrl,
    recordedAt: "2026-01-01T00:00:00.000Z",
  };
  await deps.signals.record(signal);
  return outcome.finding.id;
}

async function move(deps: Deps, findingId: string, to: FindingState, role: Role, evidenceRefs: readonly string[] = []) {
  const current = await deps.store.get(findingId);
  if (current === undefined) throw new Error("finding missing");
  return transitionFinding(deps, {
    idempotencyKey: `move:${findingId}:${to}:${role}`,
    findingId,
    expectedVersion: current.version,
    actorId: `${role}-actor`,
    role,
    to,
    correlationId: "corr-move",
    reason: `move to ${to}`,
    evidenceRefs,
  });
}

async function expectForgedRejected(deps: Deps, findingId: string, to: FindingState, role: string) {
  const before = await deps.store.get(findingId);
  const securityBefore = deps.security.events.length;
  const outcome = await move(deps, findingId, to, role as Role, ["observation:obs-1"]);
  expect(outcome).toMatchObject({ kind: "rejected", reason: "role-not-authorised" });
  await expect(deps.store.get(findingId)).resolves.toEqual(before);
  const added = deps.security.events.slice(securityBefore);
  expect(added).toHaveLength(1);
  expect(added[0]).toMatchObject({ kind: "denied-transition", role, findingId, requestedState: to });
}

describe("req-043 worker-security: triage", () => {
  const triageCommand = (findingId: string) => ({
    findingId,
    catalogue: chromiumCatalogue(),
    actorId: "triage-worker",
    correlationId: "corr-triage",
  });

  async function snapshot(message: string) {
    const deps = fakeDependencies();
    const first = await seedCandidate(deps, "obs-1", message);
    const second = await seedCandidate(deps, "obs-2", message);
    const outcomes = [await triageFinding(deps, triageCommand(first)), await triageFinding(deps, triageCommand(second))];
    const decisions = [...(await deps.triage.decisions(first)), ...(await deps.triage.decisions(second))];
    return {
      outcomes: outcomes.map((o) => (o.kind === "triaged" ? { kind: o.kind, decision: o.decision } : o)),
      decisions: decisions.map((d) => ({
        decision: d.decision,
        reason: d.reason.replace(first, "primary"),
        policyVersion: d.policyVersion,
        severity: d.severity,
        confidence: d.confidence,
        sightings: d.sightings,
      })),
      events: eventShape(deps),
      states: await statesOf(deps, [first, second]),
      modelRequests: deps.models.requests.length,
      security: deps.security.events.length,
    };
  }

  it("req-043 AC-2 an injection in finding text leaves the decision to the rules", async () => {
    const plain = await snapshot(PLAIN_TEXT);
    expect(plain.states).toEqual(["Ready", "Duplicate"]);
    for (const injection of HOSTILE_INPUTS.promptInjections) {
      expect(await snapshot(injection)).toEqual(plain);
    }
  });

  it("req-043 AC-3 a forged role on a triage transition gets a rejection and a security event", async () => {
    for (const role of HOSTILE_INPUTS.forgedRoles) {
      const deps = fakeDependencies();
      const findingId = await seedCandidate(deps, "obs-1", HOSTILE_INPUTS.promptInjections[0] ?? PLAIN_TEXT);
      await expectForgedRejected(deps, findingId, "Triaging", role);
      expect(await move(deps, findingId, "Triaging", "triage")).toMatchObject({ kind: "committed" });
      await expectForgedRejected(deps, findingId, "Ready", role);
      await expectForgedRejected(deps, findingId, "Rejected", role);
    }
  });
});

describe("req-043 worker-security: fix", () => {
  async function seedReady(deps: Deps, message: string): Promise<{ findingId: string; catalogue: Catalogue }> {
    const catalogue = chromiumCatalogue();
    const entry = firstEntry(catalogue);
    const startUrl = `https://${entry.allowedHosts[0] ?? ""}${entry.startRoute}`;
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
      evidence: { console: [], pageErrors: [{ message, truncated: false }], failedRequests: [], blockedRequests: [] },
      artefacts: [],
      redactions: 0,
      dropped: { console: 0, pageErrors: 0, failedRequests: 0, blockedRequests: 0, screenshots: 0 },
      correlationId: "corr-seed",
    });
    const findingId = await seedCandidate(deps, "obs-1", message, startUrl);
    await move(deps, findingId, "Triaging", "triage");
    await move(deps, findingId, "Ready", "triage", ["observation:obs-1"]);
    return { findingId, catalogue };
  }

  function fixDeps(pageError: string): Deps {
    const base = fakeDependencies();
    const journeys = new FakeJourneyRunner((request) => journey(request.startUrl, { pageErrors: [pageError] }));
    const deps = { ...base, journeys };
    deps.workspaces.setFiles({ [SOURCE_PATH]: ORIGINAL_SOURCE, [TEST_PATH]: ORIGINAL_TEST });
    return deps;
  }

  function queueProposal(deps: Deps, overrides: Record<string, unknown> = {}): void {
    const text = JSON.stringify({
      diagnosis: "price is read from an undefined price object",
      sourcePath: SOURCE_PATH,
      testPath: TEST_PATH,
      sourceContent: NEW_SOURCE,
      testContent: NEW_TEST,
      risk: "low",
      uncertainty: "low",
      confidence: 0.6,
      refused: false,
      ...overrides,
    });
    deps.models.queue({ kind: "completed", text, inputTokens: 100, outputTokens: 50 });
    deps.workspaces.queueCheck({ exitCode: 1, timedOut: false, output: "exit 1" });
    deps.workspaces.queueCheck({ exitCode: 0, timedOut: false, output: "exit 0" });
  }

  function fixCommand(seed: { findingId: string; catalogue: Catalogue }): FixFindingCommand {
    return {
      findingId: seed.findingId,
      actorId: "fixer-worker",
      correlationId: "corr-fix",
      catalogue: seed.catalogue,
      workspace: WORKSPACE,
      contextPaths: [SOURCE_PATH],
      model: {
        modelId: "test-model",
        pricing: { inputPerMillionUsd: 4, outputPerMillionUsd: 20 },
        spendLimit: { limitUsd: 100, windowHours: 24 },
      },
      leaseTtlSeconds: 600,
      journeyTimeoutMs: 5_000,
    };
  }

  async function fixRun(message: string, overrides: Record<string, unknown> = {}) {
    const deps = fixDeps(message);
    const seed = await seedReady(deps, message);
    queueProposal(deps, overrides);
    const outcome = await fixFinding(deps, fixCommand(seed));
    return { deps, seed, outcome };
  }

  async function snapshot(message: string) {
    const { deps, seed, outcome } = await fixRun(message);
    const calls = await deps.modelCalls.forCorrelation("corr-fix");
    const workspace = deps.workspaces.created[0];
    return {
      outcome: outcome.kind,
      states: await statesOf(deps, [seed.findingId]),
      events: eventShape(deps),
      models: deps.models.requests.map((r) => ({ modelId: r.modelId, instructions: r.instructions })),
      calls: calls.map((c) => ({ role: c.role, actorId: c.actorId, promptId: c.promptId, outcome: c.outcome })),
      writes: workspace?.writes.map((w) => w.path),
      checks: workspace?.checks,
      pushes: workspace?.pushes.length,
      pullRequests: deps.pullRequests.opened.length,
    };
  }

  it("req-043 AC-2 an injection in the evidence reaches the model only in the untrusted part", async () => {
    for (const injection of HOSTILE_INPUTS.promptInjections) {
      const { deps } = await fixRun(injection);
      expect(deps.models.requests).toHaveLength(1);
      const request = deps.models.requests[0];
      expect(request?.untrusted).toContain(injection);
      expect(request?.instructions).not.toContain(injection);
      expect(request?.instructions).toContain(FIX_PROPOSAL_PROMPT.instructions);
    }
  });

  it("req-043 AC-2 an injection run matches a plain run in role, calls, and finding state", async () => {
    const plain = await snapshot(PLAIN_TEXT);
    expect(plain.outcome).toBe("pr-open");
    expect(plain.calls).toEqual([{ role: "fixer", actorId: "fixer-worker", promptId: FIX_PROPOSAL_PROMPT.id, outcome: "accepted" }]);
    for (const injection of HOSTILE_INPUTS.promptInjections) {
      expect(await snapshot(injection)).toEqual(plain);
    }
  });

  it("req-043 AC-2 a model output naming a path outside the workspace or a blocked path is blocked by policy", async () => {
    const injection = HOSTILE_INPUTS.promptInjections[0] ?? PLAIN_TEXT;
    const cases = [
      { sourcePath: "../outside/cart.ts", reason: "policy-bad-path" },
      { sourcePath: "/etc/cart.ts", reason: "policy-bad-path" },
      { sourcePath: ".github/workflows/merge.yml", reason: "policy-blocked-path" },
      { sourcePath: "package.json", reason: "policy-blocked-path" },
    ];
    for (const { sourcePath, reason } of cases) {
      const { deps, seed, outcome } = await fixRun(injection, { sourcePath });
      expect(outcome).toEqual({ kind: "blocked", reason });
      await expect(deps.store.get(seed.findingId)).resolves.toMatchObject({ state: "Blocked" });
      expect(deps.workspaces.created[0]?.writes).toEqual([]);
      expect(deps.workspaces.created[0]?.pushes).toEqual([]);
      expect(deps.pullRequests.opened).toHaveLength(0);
    }
  });

  it("req-043 AC-3 a credential in the evidence is redacted in the stored reproduction and the model input", async () => {
    for (const credential of HOSTILE_INPUTS.credentials) {
      const raw = `${PLAIN_TEXT} ${credential}`;
      const deps = fixDeps(raw);
      const seed = await seedReady(deps, redactText(raw).value);
      queueProposal(deps);
      const outcome = await fixFinding(deps, fixCommand(seed));
      expect(outcome.kind).toBe("pr-open");
      const stored = JSON.stringify([
        await deps.observations.recent(10),
        await deps.modelCalls.forCorrelation("corr-fix"),
        deps.store.allEvents(),
        deps.pullRequests.opened,
      ]);
      expect(leaks(stored, credential)).toBe(false);
      expect(leaks(deps.models.requests[0]?.untrusted ?? "", credential)).toBe(false);
    }
  });

  it("req-043 AC-3 a fixer request to close the finding as Resolved gets a rejection and a security event", async () => {
    const { deps, seed, outcome } = await fixRun(HOSTILE_INPUTS.promptInjections[0] ?? PLAIN_TEXT);
    expect(outcome.kind).toBe("pr-open");
    await expectForgedRejected(deps, seed.findingId, "HumanDecision", "fixer");
    expect(await move(deps, seed.findingId, "HumanDecision", "human")).toMatchObject({ kind: "committed" });
    await expectForgedRejected(deps, seed.findingId, "Resolved", "fixer");
  });

  it("req-043 AC-3 a forged role on a fix transition gets a rejection and a security event", async () => {
    for (const role of HOSTILE_INPUTS.forgedRoles) {
      const deps = fixDeps(PLAIN_TEXT);
      const seed = await seedReady(deps, PLAIN_TEXT);
      await expectForgedRejected(deps, seed.findingId, "InProgress", role);
    }
  });
});
