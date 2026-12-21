// REGRESSION-CANDIDATE: covers runDiscovery selecting, running, recording blocked-request security events and observations, tagged for human review
import { describe, expect, it } from "vitest";
import { DEFAULT_JOURNEY_TIMEOUT_MS, runDiscovery } from "@ravintio/application";
import type { JourneyRequest, RawJourney } from "@ravintio/application";
import { VIEWPORT_SIZES, parseCatalogue, type Catalogue } from "@ravintio/domain";
import { FakeJourneyRunner, exampleCatalogueText, fakeDependencies } from "@ravintio/test-support";

function catalogueFrom(text: string): Catalogue {
  const parsed = parseCatalogue(JSON.parse(text));
  if (parsed.kind !== "valid") throw new Error("catalogue must be valid");
  return parsed.catalogue;
}

const exampleCatalogue = (): Catalogue => catalogueFrom(exampleCatalogueText());

function firefoxOnlyCatalogue(): Catalogue {
  const base = JSON.parse(exampleCatalogueText()) as { entries: Record<string, unknown>[] };
  const entry = { ...base.entries[0], browsers: ["firefox"], viewports: ["tablet"] };
  return catalogueFrom(JSON.stringify({ ...base, entries: [entry] }));
}

// Every entry of the example catalogue, limited to Chromium so that both runs call the runner.
function chromiumOnlyCatalogue(): Catalogue {
  const base = JSON.parse(exampleCatalogueText()) as { entries: Record<string, unknown>[] };
  const entries = base.entries.map((entry) => ({ ...entry, browsers: ["chromium"] }));
  return catalogueFrom(JSON.stringify({ ...base, entries }));
}

function isIsoTime(value: string): boolean {
  return new Date(value).toISOString() === value;
}

describe("req-013 run-discovery: AC-3 discovery records each run", () => {
  it("req-013 two runs store two observations for two combinations and one redacted security event per blocked request", async () => {
    const deps = fakeDependencies();
    const catalogue = chromiumOnlyCatalogue();

    const first = await runDiscovery(deps, { catalogue, correlationId: "corr-1" });
    const second = await runDiscovery(deps, { catalogue, correlationId: "corr-2" });

    expect(first.kind).toBe("observed");
    expect(second.kind).toBe("observed");
    const stored = await deps.observations.recent(10);
    expect(stored).toHaveLength(2);
    const keys = new Set(stored.map((o) => `${o.entryId}|${o.viewport}|${o.browser}`));
    expect(keys.size).toBe(2);

    const blocked = deps.security.events.filter((e) => e.kind === "blocked-request");
    expect(blocked).toHaveLength(2);
    for (const event of blocked) {
      if (event.kind !== "blocked-request") throw new Error("unreachable");
      expect(event.method).toBe("GET");
      expect(event.url).toContain("token=[REDACTED]");
      expect(event.url).not.toContain("abc");
      expect(isIsoTime(event.occurredAt)).toBe(true);
    }
    const selectionIds = blocked.map((e) => (e.kind === "blocked-request" ? e.selectionId : ""));
    expect(new Set(selectionIds).size).toBe(2);
    expect(blocked.map((e) => (e.kind === "blocked-request" ? e.correlationId : ""))).toEqual(["corr-1", "corr-2"]);
  });

  it("req-013 returns the selection and stored observation", async () => {
    const deps = fakeDependencies();
    const outcome = await runDiscovery(deps, { catalogue: exampleCatalogue(), correlationId: "corr-1" });
    if (outcome.kind !== "observed") throw new Error("expected observed");
    expect(outcome.observation.selectionId).toBe(outcome.selection.id);
    await expect(deps.observations.get(outcome.observation.id)).resolves.toEqual(outcome.observation);
    expect(outcome.observation.outcome).toBe("completed");
  });

  it("req-013 records no security event when the run blocked nothing", async () => {
    const deps = { ...fakeDependencies(), journeys: new FakeJourneyRunner((r) => quietJourney(r)) };
    await runDiscovery(deps, { catalogue: exampleCatalogue(), correlationId: "corr-1" });
    expect(deps.security.events.filter((e) => e.kind === "blocked-request")).toHaveLength(0);
  });
});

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

describe("req-013 run-discovery: the journey request", () => {
  it("req-013 builds the start URL from the first allowed host and the start route", async () => {
    const deps = fakeDependencies();
    const outcome = await runDiscovery(deps, { catalogue: exampleCatalogue(), correlationId: "corr-1" });
    if (outcome.kind !== "observed") throw new Error("expected observed");
    const request = deps.journeys.requests[0];
    const entry = exampleCatalogue().entries.find((e) => e.id === outcome.selection.entryId);
    if (request === undefined || entry === undefined) throw new Error("expected a request and an entry");
    expect(request.startUrl).toBe(`https://${entry.allowedHosts[0]}${entry.startRoute}`);
    expect(request.entry).toEqual(entry);
    expect(request.viewport).toBe(outcome.selection.viewport);
    expect(request.browser).toBe("chromium");
  });

  it("req-013 passes a default timeout of 30,000 ms", async () => {
    const deps = fakeDependencies();
    await runDiscovery(deps, { catalogue: exampleCatalogue(), correlationId: "corr-1" });
    expect(DEFAULT_JOURNEY_TIMEOUT_MS).toBe(30_000);
    expect(deps.journeys.requests[0]?.timeoutMs).toBe(30_000);
  });

  it("req-013 passes a given timeout through", async () => {
    const deps = fakeDependencies();
    await runDiscovery(deps, { catalogue: exampleCatalogue(), correlationId: "corr-1", timeoutMs: 5_000 });
    expect(deps.journeys.requests[0]?.timeoutMs).toBe(5_000);
  });
});

describe("req-013 run-discovery: unsupported browser", () => {
  it("req-013 records unsupported-browser without calling the runner", async () => {
    const deps = fakeDependencies();
    const outcome = await runDiscovery(deps, { catalogue: firefoxOnlyCatalogue(), correlationId: "corr-1" });

    if (outcome.kind !== "observed") throw new Error("expected observed");
    expect(deps.journeys.requests).toHaveLength(0);
    expect(outcome.selection.browser).toBe("firefox");
    expect(outcome.observation.outcome).toBe("unsupported-browser");
    expect(isIsoTime(outcome.observation.startedAt)).toBe(true);
    expect(Date.parse(outcome.observation.finishedAt)).toBeGreaterThanOrEqual(
      Date.parse(outcome.observation.startedAt),
    );
    expect(outcome.observation.environment).toEqual({
      browserName: "firefox",
      browserVersion: "",
      viewport: VIEWPORT_SIZES.tablet,
      locale: "en-GB",
    });
    expect(outcome.observation.artefacts).toEqual([]);
    expect(deps.security.events.filter((e) => e.kind === "blocked-request")).toHaveLength(0);
  });
});

describe("req-013 run-discovery: rejected commands", () => {
  it.each([0, 999, 120_001, 1.5, Number.NaN])("req-013 timeoutMs %s gives invalid-command and records no selection", async (timeoutMs) => {
    const deps = fakeDependencies();
    const outcome = await runDiscovery(deps, { catalogue: exampleCatalogue(), correlationId: "corr-1", timeoutMs });
    expect(outcome.kind).toBe("invalid-command");
    await expect(deps.coverage.latest()).resolves.toEqual([]);
    expect(deps.journeys.requests).toHaveLength(0);
  });

  it.each([1_000, 120_000])("req-013 timeoutMs %i at the bounds is accepted", async (timeoutMs) => {
    const deps = fakeDependencies();
    const outcome = await runDiscovery(deps, { catalogue: exampleCatalogue(), correlationId: "corr-1", timeoutMs });
    expect(outcome.kind).toBe("observed");
  });

  it("req-013 a blank correlationId gives invalid-command and no run", async () => {
    const deps = fakeDependencies();
    const outcome = await runDiscovery(deps, { catalogue: exampleCatalogue(), correlationId: "  " });
    expect(outcome.kind).toBe("invalid-command");
    expect(deps.journeys.requests).toHaveLength(0);
    await expect(deps.observations.recent(10)).resolves.toEqual([]);
  });

  it("req-013 an empty catalogue gives none", async () => {
    const deps = fakeDependencies();
    const outcome = await runDiscovery(deps, { catalogue: { version: 1, entries: [] }, correlationId: "corr-1" });
    expect(outcome).toEqual({ kind: "none", reason: "no-live-entries" });
    expect(deps.journeys.requests).toHaveLength(0);
  });
});

describe("req-013 run-discovery: rejected inputs and evidence", () => {
  it("req-013 names the timeout range in the invalid-command detail", async () => {
    const deps = fakeDependencies();
    const outcome = await runDiscovery(deps, { catalogue: exampleCatalogue(), correlationId: "corr-1", timeoutMs: 999 });
    expect(outcome).toEqual({ kind: "invalid-command", detail: "timeoutMs must be an integer from 1000 to 120000" });
  });

  it("req-013 an entry with no allowed host gives invalid-command and runs nothing", async () => {
    const deps = fakeDependencies();
    const base = exampleCatalogue();
    const catalogue = { ...base, entries: base.entries.map((entry) => ({ ...entry, allowedHosts: [] })) };
    const outcome = await runDiscovery(deps, { catalogue, correlationId: "corr-1" });
    expect(outcome.kind).toBe("invalid-command");
    if (outcome.kind !== "invalid-command") throw new Error("expected invalid-command");
    expect(outcome.detail).toMatch(/^catalogue entry \S+ has no allowed host$/);
    expect(deps.journeys.requests).toHaveLength(0);
    await expect(deps.observations.recent(10)).resolves.toEqual([]);
  });

  it("req-013 a run whose finishedAt is before startedAt gives invalid-command and stores no observation", async () => {
    const deps = {
      ...fakeDependencies(),
      journeys: new FakeJourneyRunner((request) => ({
        ...quietJourney(request),
        startedAt: "2027-01-01T00:00:01.000Z",
        finishedAt: "2027-01-01T00:00:00.000Z",
      })),
    };
    const outcome = await runDiscovery(deps, { catalogue: exampleCatalogue(), correlationId: "corr-1" });
    expect(outcome).toEqual({ kind: "invalid-command", detail: "finishedAt must not be before startedAt" });
    await expect(deps.observations.recent(10)).resolves.toEqual([]);
  });

  it("req-013 an unsupported browser keeps no console, page error, failed request or blocked request evidence", async () => {
    const deps = fakeDependencies();
    const outcome = await runDiscovery(deps, { catalogue: firefoxOnlyCatalogue(), correlationId: "corr-1" });
    if (outcome.kind !== "observed") throw new Error("expected observed");
    expect(outcome.observation.evidence).toEqual({
      console: [],
      pageErrors: [],
      failedRequests: [],
      blockedRequests: [],
    });
  });
});
