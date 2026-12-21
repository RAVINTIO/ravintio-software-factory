// REGRESSION-CANDIDATE: covers runDiscovery recording one Candidate per extracted signal with its stored signal and observation reference, and a quiet run creating nothing, tagged for human review
import { describe, expect, it } from "vitest";
import { runDiscovery } from "@ravintio/application";
import type { Dependencies, JourneyRequest, RawJourney, RunDiscoveryCommand } from "@ravintio/application";
import { VIEWPORT_SIZES, parseCatalogue, type Catalogue } from "@ravintio/domain";
import { FakeJourneyRunner, exampleCatalogueText, fakeDependencies } from "@ravintio/test-support";

function catalogueFrom(text: string): Catalogue {
  const parsed = parseCatalogue(JSON.parse(text));
  if (parsed.kind !== "valid") throw new Error("catalogue must be valid");
  return parsed.catalogue;
}

// Every entry of the example catalogue, limited to Chromium so that the runner is called.
function chromiumOnlyCatalogue(): Catalogue {
  const base = JSON.parse(exampleCatalogueText()) as { entries: Record<string, unknown>[] };
  const entries = base.entries.map((entry) => ({ ...entry, browsers: ["chromium"] }));
  return catalogueFrom(JSON.stringify({ ...base, entries }));
}

function firefoxOnlyCatalogue(): Catalogue {
  const base = JSON.parse(exampleCatalogueText()) as { entries: Record<string, unknown>[] };
  const entry = { ...base.entries[0], browsers: ["firefox"], viewports: ["tablet"] };
  return catalogueFrom(JSON.stringify({ ...base, entries: [entry] }));
}

function isIsoTime(value: string): boolean {
  return new Date(value).toISOString() === value;
}

// One page error, one 500 response, and one blocked request. Only the first two are signals.
function journeyWithDefects(request: JourneyRequest): RawJourney {
  return {
    outcome: "completed",
    startUrl: request.startUrl,
    startedAt: "2027-01-01T00:00:00.000Z",
    finishedAt: "2027-01-01T00:00:01.000Z",
    environment: {
      browserName: "chromium",
      browserVersion: "0.0.0",
      viewport: VIEWPORT_SIZES[request.viewport],
      locale: "en-GB",
    },
    console: [],
    pageErrors: ["TypeError: cannot read price of undefined"],
    failedRequests: [{ method: "GET", url: "https://shop.example/api/cart", status: 500 }],
    blockedRequests: [{ method: "GET", url: "https://cdn.other.example/x.js?token=abc" }],
    screenshot: null,
  };
}

function quietJourney(request: JourneyRequest): RawJourney {
  return {
    outcome: "completed",
    startUrl: request.startUrl,
    startedAt: "2027-01-01T00:00:00.000Z",
    finishedAt: "2027-01-01T00:00:01.000Z",
    environment: {
      browserName: "chromium",
      browserVersion: "0.0.0",
      viewport: VIEWPORT_SIZES[request.viewport],
      locale: "en-GB",
    },
    console: [],
    pageErrors: [],
    failedRequests: [],
    blockedRequests: [],
    screenshot: null,
  };
}

function defectDeps() {
  return { ...fakeDependencies(), journeys: new FakeJourneyRunner(journeyWithDefects) };
}

async function runObserved(deps: Dependencies, command: RunDiscoveryCommand) {
  const outcome = await runDiscovery(deps, command);
  if (outcome.kind !== "observed") throw new Error("expected observed");
  return outcome;
}

describe("req-016 candidate-signals: AC-1 each signal becomes a Candidate", () => {
  it("req-016 a journey with a page error, a 500 response and a blocked request yields two candidates", async () => {
    const deps = defectDeps();
    const outcome = await runObserved(deps, { catalogue: chromiumOnlyCatalogue(), correlationId: "corr-1" });

    expect(outcome.candidates).toHaveLength(2);
  });

  it("req-016 each candidate has a stored signal that carries the observation reference", async () => {
    const deps = defectDeps();
    const outcome = await runObserved(deps, { catalogue: chromiumOnlyCatalogue(), correlationId: "corr-1" });

    for (const findingId of outcome.candidates) {
      const signal = await deps.signals.get(findingId);
      expect(signal).toBeDefined();
      expect(signal?.findingId).toBe(findingId);
      expect(signal?.observationId).toBe(outcome.observation.id);
      expect(signal?.entryId).toBe(outcome.selection.entryId);
      expect(signal?.viewport).toBe(outcome.selection.viewport);
      expect(signal?.browser).toBe(outcome.selection.browser);
      expect(isIsoTime(signal?.recordedAt ?? "")).toBe(true);
    }
  });

  it("req-016 the stored signals hold the category, message and url of each signal", async () => {
    const deps = defectDeps();
    const outcome = await runObserved(deps, { catalogue: chromiumOnlyCatalogue(), correlationId: "corr-1" });
    const [pageErrorId, serverErrorId] = outcome.candidates;
    if (pageErrorId === undefined || serverErrorId === undefined) throw new Error("expected two candidates");

    const pageError = await deps.signals.get(pageErrorId);
    const serverError = await deps.signals.get(serverErrorId);
    expect(pageError).toMatchObject({
      category: "page-error",
      message: "TypeError: cannot read price of undefined",
      url: outcome.observation.startUrl,
    });
    expect(serverError).toMatchObject({
      category: "server-error",
      message: "status 500",
      url: "https://shop.example/api/cart",
    });
  });

  it("req-016 each candidate is a Candidate event with the discovery role and the observation evidence reference", async () => {
    const deps = defectDeps();
    const outcome = await runObserved(deps, { catalogue: chromiumOnlyCatalogue(), correlationId: "corr-1" });

    for (const findingId of outcome.candidates) {
      const signal = await deps.signals.get(findingId);
      const events = deps.store.allEvents().filter((event) => event.findingId === findingId);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        role: "discovery",
        toState: "Candidate",
        evidenceRefs: [`observation:${outcome.observation.id}`],
        reason: `${signal?.category} signal from observation ${outcome.observation.id}`,
      });
    }
  });

  it("req-016 each candidate finding is stored in the Candidate state", async () => {
    const deps = defectDeps();
    const outcome = await runObserved(deps, { catalogue: chromiumOnlyCatalogue(), correlationId: "corr-1" });

    for (const findingId of outcome.candidates) {
      await expect(deps.store.get(findingId)).resolves.toMatchObject({ id: findingId, state: "Candidate" });
    }
  });

  it("req-016 candidates are listed in signal order", async () => {
    const deps = defectDeps();
    const outcome = await runObserved(deps, { catalogue: chromiumOnlyCatalogue(), correlationId: "corr-1" });

    const categories: (string | undefined)[] = [];
    for (const findingId of outcome.candidates) {
      categories.push((await deps.signals.get(findingId))?.category);
    }
    expect(categories).toEqual(["page-error", "server-error"]);
  });

  it("req-016 a candidate that is not committed records no signal and leaves its id out", async () => {
    const deps = defectDeps();
    const commit = deps.store.commit.bind(deps.store);
    const rejectedIds: string[] = [];
    deps.store.commit = async (input) => {
      if (rejectedIds.length === 0) {
        rejectedIds.push(input.finding.id);
        return { kind: "version-conflict", actualVersion: 1 };
      }
      return commit(input);
    };
    const outcome = await runObserved(deps, { catalogue: chromiumOnlyCatalogue(), correlationId: "corr-1" });

    const [rejectedId] = rejectedIds;
    if (rejectedId === undefined) throw new Error("expected a rejected candidate");
    expect(outcome.candidates).toHaveLength(1);
    expect(outcome.candidates).not.toContain(rejectedId);
    expect(await deps.signals.get(rejectedId)).toBeUndefined();
    const [committedId] = outcome.candidates;
    if (committedId === undefined) throw new Error("expected one committed candidate");
    expect(await deps.signals.get(committedId)).toMatchObject({ category: "server-error" });
  });
});

describe("req-016 candidate-signals: AC-2 a quiet run creates nothing", () => {
  it("req-016 a quiet journey gives an empty candidates list and no finding", async () => {
    const deps = { ...fakeDependencies(), journeys: new FakeJourneyRunner(quietJourney) };
    const outcome = await runObserved(deps, { catalogue: chromiumOnlyCatalogue(), correlationId: "corr-1" });

    expect(outcome.candidates).toEqual([]);
    expect(deps.store.allEvents()).toEqual([]);
  });

  it("req-016 an unsupported browser run gives an empty candidates list and no finding", async () => {
    const deps = fakeDependencies();
    const outcome = await runObserved(deps, { catalogue: firefoxOnlyCatalogue(), correlationId: "corr-1" });

    expect(outcome.observation.outcome).toBe("unsupported-browser");
    expect(outcome.candidates).toEqual([]);
    expect(deps.store.allEvents()).toEqual([]);
  });
});

describe("req-016 candidate-signals: actor on candidate events", () => {
  it("req-016 the default actor is discovery-worker on every candidate event", async () => {
    const deps = defectDeps();
    await runObserved(deps, { catalogue: chromiumOnlyCatalogue(), correlationId: "corr-1" });

    const events = deps.store.allEvents();
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((event) => event.actorId === "discovery-worker")).toBe(true);
  });

  it("req-016 a passed actorId is used on every candidate event", async () => {
    const deps = defectDeps();
    await runObserved(deps, {
      catalogue: chromiumOnlyCatalogue(),
      correlationId: "corr-1",
      actorId: "worker-7",
    });

    const events = deps.store.allEvents();
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((event) => event.actorId === "worker-7")).toBe(true);
  });
});
