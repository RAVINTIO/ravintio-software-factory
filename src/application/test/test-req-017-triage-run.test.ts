// REGRESSION-CANDIDATE: covers triageFinding merging repeats, promoting the primary by policy, rejecting unknown entries, and recording every decision, tagged for human review
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { recordCandidate, transitionFinding, triageFinding } from "@ravintio/application";
import type { FindingSignal } from "@ravintio/application";
import { TRIAGE_POLICY_VERSION, dedupBasis, normaliseSignal, parseCatalogue, type Catalogue } from "@ravintio/domain";
import { exampleCatalogueText, fakeDependencies } from "@ravintio/test-support";

type Deps = ReturnType<typeof fakeDependencies>;

function exampleCatalogue(): Catalogue {
  const parsed = parseCatalogue(JSON.parse(exampleCatalogueText()));
  if (parsed.kind !== "valid") throw new Error("catalogue must be valid");
  return parsed.catalogue;
}

function entryIdOf(catalogue: Catalogue): string {
  const entry = catalogue.entries[0];
  if (entry === undefined) throw new Error("catalogue has no entry");
  return entry.id;
}

async function seedCandidate(
  deps: Deps,
  observationId: string,
  entryId: string,
  overrides: Partial<FindingSignal> = {},
): Promise<string> {
  const outcome = await recordCandidate(deps, {
    idempotencyKey: `candidate:${observationId}:0`,
    actorId: "discovery-worker",
    role: "discovery",
    correlationId: "corr-seed",
    reason: `page-error signal from observation ${observationId}`,
    evidenceRefs: [`observation:${observationId}`],
  });
  if (outcome.kind !== "committed") throw new Error("expected a committed candidate");
  const findingId = outcome.finding.id;
  await deps.signals.record({
    findingId,
    observationId,
    entryId,
    viewport: "desktop",
    browser: "chromium",
    category: "page-error",
    message: "TypeError: cannot read price of undefined",
    url: "https://shop.example/cart",
    recordedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  });
  return findingId;
}

function command(findingId: string, catalogue: Catalogue) {
  return { findingId, catalogue, actorId: "triage-worker", correlationId: "corr-triage" };
}

function sha256Hex(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

describe("req-017 triage-run: AC-1 a repeat merges and promotes the primary", () => {
  async function twoObservations() {
    const deps = fakeDependencies();
    const catalogue = exampleCatalogue();
    const entryId = entryIdOf(catalogue);
    const first = await seedCandidate(deps, "obs-1", entryId);
    const second = await seedCandidate(deps, "obs-2", entryId);
    return { deps, catalogue, entryId, first, second };
  }

  it("req-017 the first triage leaves the finding Triaging with a deferred decision", async () => {
    const { deps, catalogue, first } = await twoObservations();

    const outcome = await triageFinding(deps, command(first, catalogue));

    expect(outcome).toMatchObject({ kind: "triaged", decision: "deferred", primaryFindingId: first });
    await expect(deps.store.get(first)).resolves.toMatchObject({ state: "Triaging" });
    const decisions = await deps.triage.decisions(first);
    expect(decisions).toHaveLength(1);
    expect(decisions[0]).toMatchObject({ decision: "deferred", reason: "below-threshold", sightings: 1 });
  });

  it("req-017 the second triage makes the repeat a Duplicate with a merged decision", async () => {
    const { deps, catalogue, first, second } = await twoObservations();
    await triageFinding(deps, command(first, catalogue));

    const outcome = await triageFinding(deps, command(second, catalogue));

    expect(outcome).toMatchObject({ kind: "triaged", decision: "merged", primaryFindingId: first });
    await expect(deps.store.get(second)).resolves.toMatchObject({ state: "Duplicate" });
    const decisions = await deps.triage.decisions(second);
    expect(decisions).toHaveLength(1);
    expect(decisions[0]).toMatchObject({
      decision: "merged",
      reason: `duplicate-of:${first}`,
      primaryFindingId: first,
      sightings: 2,
    });
  });

  it("req-017 a third repeat merges into the Ready primary without deciding it again", async () => {
    const deps = fakeDependencies();
    const catalogue = exampleCatalogue();
    const entryId = entryIdOf(catalogue);
    const first = await seedCandidate(deps, "obs-1", entryId);
    const second = await seedCandidate(deps, "obs-2", entryId);
    const third = await seedCandidate(deps, "obs-3", entryId);
    await triageFinding(deps, command(first, catalogue));
    await triageFinding(deps, command(second, catalogue));

    const outcome = await triageFinding(deps, command(third, catalogue));

    expect(outcome).toMatchObject({ kind: "triaged", decision: "merged", primaryFindingId: first });
    await expect(deps.store.get(first)).resolves.toMatchObject({ state: "Ready" });
    await expect(deps.store.get(third)).resolves.toMatchObject({ state: "Duplicate" });
    const decisions = await deps.triage.decisions(first);
    expect(decisions.map((d) => d.decision)).toEqual(["deferred", "promoted"]);
  });

  it("req-017 claim and duplicate transitions carry no evidence references", async () => {
    const deps = fakeDependencies();
    const catalogue = exampleCatalogue();
    const entryId = entryIdOf(catalogue);
    const first = await seedCandidate(deps, "obs-1", entryId);
    const second = await seedCandidate(deps, "obs-2", entryId);
    await triageFinding(deps, command(first, catalogue));
    await triageFinding(deps, command(second, catalogue));

    const claim = (await deps.store.events(first)).find((e) => e.toState === "Triaging");
    const duplicate = (await deps.store.events(second)).find((e) => e.toState === "Duplicate");
    expect(claim?.evidenceRefs).toEqual([]);
    expect(duplicate?.evidenceRefs).toEqual([]);
  });

  it("req-017 the second triage promotes the primary to Ready with the observation evidence reference", async () => {
    const { deps, catalogue, first, second } = await twoObservations();
    await triageFinding(deps, command(first, catalogue));
    await triageFinding(deps, command(second, catalogue));

    await expect(deps.store.get(first)).resolves.toMatchObject({ state: "Ready" });
    const decisions = await deps.triage.decisions(first);
    expect(decisions.map((d) => d.decision)).toEqual(["deferred", "promoted"]);
    expect(decisions[1]).toMatchObject({ reason: "severity-threshold-met", sightings: 2, primaryFindingId: first });
    const ready = deps.store.allEvents().filter((e) => e.findingId === first && e.toState === "Ready");
    expect(ready).toHaveLength(1);
    expect(ready[0]?.evidenceRefs).toEqual(["observation:obs-1"]);
  });

  it("req-017 the dedup key is the sha256 hex of the dedup basis", async () => {
    const { deps, catalogue, entryId, first } = await twoObservations();
    const signal = await deps.signals.get(first);
    if (signal === undefined) throw new Error("expected signal");
    const expected = sha256Hex(dedupBasis(entryId, normaliseSignal(signal)));

    const outcome = await triageFinding(deps, command(first, catalogue));

    expect(outcome).toMatchObject({ kind: "triaged", dedupKey: expected });
    expect(expected).toMatch(/^[0-9a-f]{64}$/);
    const decisions = await deps.triage.decisions(first);
    expect(decisions[0]?.dedupKey).toBe(expected);
  });

  it("req-017 transition events of triage carry the triage role and actor", async () => {
    const { deps, catalogue, first, second } = await twoObservations();
    await triageFinding(deps, command(first, catalogue));
    await triageFinding(deps, command(second, catalogue));

    const triageEvents = deps.store
      .allEvents()
      .filter((e) => e.toState !== "Candidate");
    expect(triageEvents.length).toBeGreaterThanOrEqual(4);
    expect(triageEvents.every((e) => e.role === "triage")).toBe(true);
    expect(triageEvents.every((e) => e.actorId === "triage-worker")).toBe(true);
    expect(triageEvents.every((e) => e.correlationId === "corr-triage")).toBe(true);
  });

  it("req-017 decisions record policy version, classification, sightings, actor and correlation", async () => {
    const { deps, catalogue, first } = await twoObservations();
    await triageFinding(deps, command(first, catalogue));

    const [decision] = await deps.triage.decisions(first);
    expect(decision).toMatchObject({
      findingId: first,
      observationId: "obs-1",
      policyVersion: TRIAGE_POLICY_VERSION,
      severity: "high",
      confidence: "low",
      reproducibility: "once",
      sightings: 1,
      actorId: "triage-worker",
      correlationId: "corr-triage",
    });
    const claim = (await deps.store.events(first)).find((e) => e.toState === "Triaging");
    expect(decision?.decidedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/);
    expect((decision?.decidedAt ?? "") > (claim?.occurredAt ?? "")).toBe(true);
    expect(typeof decision?.id).toBe("string");
    expect(decision?.id).not.toBe("");
    expect(decision).toHaveProperty("customerImpact");
    expect(decision).toHaveProperty("owner");
  });
});

describe("req-017 triage-run: AC-2 rejection keeps its reason", () => {
  it("req-017 an entry missing from the catalogue moves the finding to Rejected with reason unknown-entry", async () => {
    const deps = fakeDependencies();
    const catalogue = exampleCatalogue();
    const finding = await seedCandidate(deps, "obs-1", "no-such-entry");

    const outcome = await triageFinding(deps, command(finding, catalogue));

    expect(outcome).toMatchObject({ kind: "triaged", decision: "rejected", primaryFindingId: null });
    await expect(deps.store.get(finding)).resolves.toMatchObject({ state: "Rejected" });
    const decisions = await deps.triage.decisions(finding);
    expect(decisions).toHaveLength(1);
    expect(decisions[0]).toMatchObject({
      decision: "rejected",
      reason: "unknown-entry",
      primaryFindingId: null,
      sightings: 1,
      customerImpact: null,
      owner: null,
    });
    const rejected = deps.store.allEvents().filter((e) => e.toState === "Rejected");
    expect(rejected).toHaveLength(1);
    expect(rejected[0]).toMatchObject({ role: "triage", reason: "unknown-entry" });
  });

  it("req-017 the rejection transition carries no evidence references", async () => {
    const deps = fakeDependencies();
    const finding = await seedCandidate(deps, "obs-1", "no-such-entry");

    await triageFinding(deps, command(finding, exampleCatalogue()));

    const rejected = (await deps.store.events(finding)).find((e) => e.toState === "Rejected");
    expect(rejected?.evidenceRefs).toEqual([]);
  });

  it("req-017 a rejected finding does not register a dedup key", async () => {
    const deps = fakeDependencies();
    const catalogue = exampleCatalogue();
    const finding = await seedCandidate(deps, "obs-1", "no-such-entry");

    const outcome = await triageFinding(deps, command(finding, catalogue));
    if (outcome.kind !== "triaged") throw new Error("expected triaged");

    const probe = await deps.triage.register(outcome.dedupKey, "probe-finding", "obs-probe", "2026-01-01T00:00:00.000Z");
    expect(probe).toEqual({ primaryFindingId: "probe-finding", sightings: 1 });
  });
});

describe("req-017 triage-run: refusals", () => {
  it("req-017 an empty findingId, actorId or correlationId is an invalid command", async () => {
    const deps = fakeDependencies();
    const catalogue = exampleCatalogue();

    for (const bad of [
      { findingId: "", catalogue, actorId: "a", correlationId: "c" },
      { findingId: "f", catalogue, actorId: "   ", correlationId: "c" },
      { findingId: "f", catalogue, actorId: "a", correlationId: "" },
    ]) {
      await expect(triageFinding(deps, bad)).resolves.toMatchObject({ kind: "invalid-command" });
    }
    expect(deps.store.allEvents()).toEqual([]);
  });

  it("req-017 the invalid-command detail names the three required fields", async () => {
    const deps = fakeDependencies();

    await expect(
      triageFinding(deps, { findingId: "f", catalogue: exampleCatalogue(), actorId: "a", correlationId: " " }),
    ).resolves.toEqual({
      kind: "invalid-command",
      detail: "findingId, actorId and correlationId must be non-empty",
    });
  });

  it("req-017 a store that refuses the claim fails the run and leaves the finding Candidate", async () => {
    const deps = fakeDependencies();
    const catalogue = exampleCatalogue();
    const finding = await seedCandidate(deps, "obs-1", entryIdOf(catalogue));
    deps.store.commit = async () => ({ kind: "version-conflict", actualVersion: 9 });

    await expect(triageFinding(deps, command(finding, catalogue))).rejects.toThrow(
      "triage: transition to Triaging failed: version-conflict",
    );
    await expect(deps.store.get(finding)).resolves.toMatchObject({ state: "Candidate" });
    await expect(deps.triage.decisions(finding)).resolves.toEqual([]);
  });

  it("req-017 an unknown finding is not-found", async () => {
    const deps = fakeDependencies();

    await expect(triageFinding(deps, command("finding-missing", exampleCatalogue()))).resolves.toEqual({
      kind: "not-found",
      findingId: "finding-missing",
    });
  });

  it("req-017 a Candidate without a stored signal is no-signal and stays Candidate", async () => {
    const deps = fakeDependencies();
    const created = await recordCandidate(deps, {
      idempotencyKey: "candidate:x:0",
      actorId: "discovery-worker",
      role: "discovery",
      correlationId: "corr-seed",
      reason: "seed",
      evidenceRefs: ["observation:x"],
    });
    if (created.kind !== "committed") throw new Error("expected committed");
    const id = created.finding.id;

    await expect(triageFinding(deps, command(id, exampleCatalogue()))).resolves.toEqual({
      kind: "no-signal",
      findingId: id,
    });
    await expect(deps.store.get(id)).resolves.toMatchObject({ state: "Candidate" });
    await expect(deps.triage.decisions(id)).resolves.toEqual([]);
  });

  it("req-017 a finding that is not a Candidate is not-candidate and records nothing", async () => {
    const deps = fakeDependencies();
    const catalogue = exampleCatalogue();
    const id = await seedCandidate(deps, "obs-1", entryIdOf(catalogue));
    const moved = await transitionFinding(deps, {
      idempotencyKey: "manual:triaging",
      findingId: id,
      expectedVersion: 1,
      actorId: "someone",
      role: "triage",
      to: "Triaging",
      correlationId: "corr-manual",
      reason: "manual claim",
      evidenceRefs: [],
    });
    expect(moved.kind).toBe("committed");

    await expect(triageFinding(deps, command(id, catalogue))).resolves.toEqual({
      kind: "not-candidate",
      findingId: id,
      state: "Triaging",
    });
    await expect(deps.triage.decisions(id)).resolves.toEqual([]);
  });
});
