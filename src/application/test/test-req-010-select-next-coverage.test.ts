// req-010: selectNextCoverage stores each selection and rotates across combinations.
import { describe, expect, it } from "vitest";
import { selectNextCoverage } from "@ravintio/application";
import { parseCatalogue, type Catalogue } from "@ravintio/domain";
import { exampleCatalogueText, fakeDependencies } from "@ravintio/test-support";

const START = "2027-01-01T00:00:00.000Z";
const ONE_HOUR_LATER = "2027-01-01T01:00:00.000Z";
const PAST_REVIEW = "2028-01-01T00:00:00.000Z";

function exampleCatalogue(): Catalogue {
  const parsed = parseCatalogue(JSON.parse(exampleCatalogueText()));
  if (parsed.kind !== "valid") throw new Error("example catalogue must be valid");
  return parsed.catalogue;
}

// Builds dependencies whose clock returns `current`, which the test moves between calls.
function harness() {
  let current = START;
  const deps = { ...fakeDependencies(), clock: { now: () => current } };
  return {
    deps,
    setNow: (iso: string): void => {
      current = iso;
    },
  };
}

const combinationKey = (selection: { entryId: string; viewport: string; browser: string }): string =>
  `${selection.entryId}|${selection.viewport}|${selection.browser}`;

describe("req-010 select-next-coverage: AC-1 the store keeps the selection", () => {
  it("records one selection with the catalogue version, rationale, correlation id and clock time", async () => {
    const { deps } = harness();

    const outcome = await selectNextCoverage(deps, { catalogue: exampleCatalogue(), correlationId: "corr-1" });

    expect(outcome.kind).toBe("selected");
    if (outcome.kind !== "selected") throw new Error("expected selected");
    expect(outcome.selection).toMatchObject({
      catalogueVersion: 1,
      correlationId: "corr-1",
      selectedAt: START,
    });
    expect(outcome.selection.rationale).toBeDefined();
    expect(outcome.selection.id).toMatch(/^finding-\d+$/);
    await expect(deps.coverage.latest()).resolves.toEqual([outcome.selection]);
  });
});

describe("req-010 select-next-coverage: AC-2 the next call rotates", () => {
  it("picks a different entry, viewport or browser when called again one hour later", async () => {
    const { deps, setNow } = harness();
    const catalogue = exampleCatalogue();
    const first = await selectNextCoverage(deps, { catalogue, correlationId: "corr-1" });
    setNow(ONE_HOUR_LATER);

    const second = await selectNextCoverage(deps, { catalogue, correlationId: "corr-2" });

    if (first.kind !== "selected" || second.kind !== "selected") throw new Error("expected two selections");
    expect(combinationKey(second.selection)).not.toBe(combinationKey(first.selection));
    await expect(deps.coverage.latest()).resolves.toHaveLength(2);
  });
});

describe("req-010 select-next-coverage: invalid commands record nothing", () => {
  it.each(["", "   "])("returns invalid-command for correlation id %j and records nothing", async (correlationId) => {
    const { deps } = harness();

    const outcome = await selectNextCoverage(deps, { catalogue: exampleCatalogue(), correlationId });

    expect(outcome.kind).toBe("invalid-command");
    await expect(deps.coverage.latest()).resolves.toEqual([]);
  });

  it("explains a blank correlation id in the invalid-command detail", async () => {
    const { deps } = harness();

    const outcome = await selectNextCoverage(deps, { catalogue: exampleCatalogue(), correlationId: " " });

    expect(outcome).toEqual({ kind: "invalid-command", detail: "correlationId must not be blank" });
  });
});

describe("req-010 select-next-coverage: no live entries records nothing", () => {
  it("returns none with no-live-entries when every entry is past review, and records nothing", async () => {
    const { deps, setNow } = harness();
    setNow(PAST_REVIEW);

    const outcome = await selectNextCoverage(deps, { catalogue: exampleCatalogue(), correlationId: "corr-1" });

    expect(outcome).toMatchObject({ kind: "none", reason: "no-live-entries" });
    await expect(deps.coverage.latest()).resolves.toEqual([]);
  });
});
