// REGRESSION-CANDIDATE: covers the pure coverage selection rule (score, staleness floor and cap, review skipping, tie break, frozen output, no input mutation), tagged for human review
import { describe, expect, it } from "vitest";
import {
  MAX_STALENESS_HOURS,
  parseCatalogue,
  selectCoverage,
  type Browser,
  type Catalogue,
  type CoverageEntry,
  type CoverageSelectionDecision,
  type LatestSelection,
  type SelectionRationale,
  type Viewport,
} from "../src/index.ts";

const NOW = "2026-12-21T09:00:00Z";
const HOUR_MS = 60 * 60 * 1000;

function hoursBefore(hours: number): string {
  return new Date(Date.parse(NOW) - hours * HOUR_MS).toISOString();
}

function minutesBefore(minutes: number): string {
  return new Date(Date.parse(NOW) - minutes * 60 * 1000).toISOString();
}

function entry(overrides: Partial<CoverageEntry> = {}): CoverageEntry {
  return {
    id: "checkout",
    environment: "staging",
    allowedHosts: ["app.example.test"],
    auth: { method: "none" },
    startRoute: "/",
    setup: ["seed"],
    cleanup: ["reset"],
    viewports: ["desktop"],
    browsers: ["chromium"],
    checks: ["functional"],
    risk: "low",
    traffic: "low",
    businessPriority: "low",
    owner: "discovery",
    reviewBy: "2027-06-30",
    ...overrides,
  };
}

function catalogueOf(entries: readonly CoverageEntry[], version = 1): Catalogue {
  const result = parseCatalogue({ version, entries });
  expect(result.kind).toBe("valid");
  if (result.kind !== "valid") {
    throw new Error("fixture catalogue must parse");
  }
  return result.catalogue;
}

function selection(
  entryId: string,
  viewport: Viewport,
  browser: Browser,
  selectedAt: string,
): LatestSelection {
  return { entryId, viewport, browser, selectedAt };
}

type Selected = Extract<CoverageSelectionDecision, { kind: "selected" }>;

function picked(decision: CoverageSelectionDecision): Selected {
  expect(decision.kind).toBe("selected");
  if (decision.kind !== "selected") {
    throw new Error(`expected a selected result, got ${decision.kind}`);
  }
  return decision;
}

function rationaleOf(decision: CoverageSelectionDecision): SelectionRationale {
  return picked(decision).rationale;
}

describe("req-009 selection-policy: AC-1 the highest score wins", () => {
  it("req-009 AC-1: the higher priority live entry wins with neverRun true and staleness 168", () => {
    const catalogue = catalogueOf([
      entry({ id: "beta", risk: "low", traffic: "low", businessPriority: "low" }),
      entry({ id: "alpha", risk: "high", traffic: "high", businessPriority: "high" }),
    ]);

    const result = picked(selectCoverage(catalogue, [], NOW));

    expect(result.entryId).toBe("alpha");
    expect(result.rationale.neverRun).toBe(true);
    expect(result.rationale.stalenessHours).toBe(168);
    expect(result.rationale.score).toBe(result.rationale.priorityPoints + 168);
  });
});

describe("req-009 selection-policy: AC-2 staleness rotates combinations", () => {
  it("req-009 AC-2: the viewport selected an hour ago loses to the never-run viewport", () => {
    const catalogue = catalogueOf([entry({ viewports: ["mobile", "desktop"], browsers: ["chromium"] })]);
    const latest = [selection("checkout", "mobile", "chromium", hoursBefore(1))];

    const result = picked(selectCoverage(catalogue, latest, NOW));

    expect(result.entryId).toBe("checkout");
    expect(result.viewport).toBe("desktop");
    expect(result.browser).toBe("chromium");
    expect(result.rationale.neverRun).toBe(true);
    expect(result.rationale.stalenessHours).toBe(168);
  });

  it("req-009 AC-2: equal scores break the tie by entry id first", () => {
    const catalogue = catalogueOf([
      entry({ id: "beta" }),
      entry({ id: "alpha" }),
    ]);

    const result = picked(selectCoverage(catalogue, [], NOW));

    expect(result.entryId).toBe("alpha");
  });

  it("req-009 AC-2: equal scores on one entry break the tie by viewport in ascending order", () => {
    const catalogue = catalogueOf([entry({ viewports: ["tablet", "desktop", "mobile"], browsers: ["chromium"] })]);

    const result = picked(selectCoverage(catalogue, [], NOW));

    expect(result.viewport).toBe("desktop");
  });

  it("req-009 AC-2: equal scores on one viewport break the tie by browser in ascending order", () => {
    const catalogue = catalogueOf([entry({ viewports: ["desktop"], browsers: ["webkit", "firefox", "chromium"] })]);

    const result = picked(selectCoverage(catalogue, [], NOW));

    expect(result.browser).toBe("chromium");
  });

  it("req-009 AC-2: a higher score wins even when its entry id sorts later and is listed first", () => {
    const catalogue = catalogueOf([
      entry({ id: "zulu", risk: "high", traffic: "high", businessPriority: "high" }),
      entry({ id: "alpha", risk: "low", traffic: "low", businessPriority: "low" }),
    ]);

    const result = picked(selectCoverage(catalogue, [], NOW));

    expect(result.entryId).toBe("zulu");
  });

  it("req-009 AC-2: equal scores break the tie by entry id when the smaller id is listed first", () => {
    const catalogue = catalogueOf([entry({ id: "alpha" }), entry({ id: "beta" })]);

    const result = picked(selectCoverage(catalogue, [], NOW));

    expect(result.entryId).toBe("alpha");
  });

  it("req-009 AC-2: equal scores on one viewport break the tie by browser when the smallest browser is listed first", () => {
    const catalogue = catalogueOf([entry({ viewports: ["desktop"], browsers: ["chromium", "firefox", "webkit"] })]);

    const result = picked(selectCoverage(catalogue, [], NOW));

    expect(result.browser).toBe("chromium");
  });
});

describe("req-009 selection-policy: latest selection per combination", () => {
  it("req-009 latest: the most recent selection of a combination sets its staleness, whichever row comes first", () => {
    const catalogue = catalogueOf([entry()]);
    const newerFirst = [
      selection("checkout", "desktop", "chromium", hoursBefore(1)),
      selection("checkout", "desktop", "chromium", hoursBefore(5)),
    ];
    const olderFirst = [...newerFirst].reverse();

    expect(rationaleOf(selectCoverage(catalogue, newerFirst, NOW)).stalenessHours).toBe(1);
    expect(rationaleOf(selectCoverage(catalogue, olderFirst, NOW)).stalenessHours).toBe(1);
  });
});

describe("req-009 selection-policy: AC-3 stale reviews never run", () => {
  it("req-009 AC-3: an entry past its review date is listed under skippedForReview and yields none", () => {
    const catalogue = catalogueOf([entry({ id: "stale", reviewBy: "2026-12-20" })]);

    const result = selectCoverage(catalogue, [], NOW);

    expect(result).toEqual({
      kind: "none",
      reason: "no-live-entries",
      skippedForReview: ["stale"],
    });
  });

  it("req-009 AC-3: a stale entry is skipped while a live entry is selected and listed in rationale", () => {
    const catalogue = catalogueOf([
      entry({ id: "stale", reviewBy: "2026-12-20", risk: "high", traffic: "high", businessPriority: "high" }),
      entry({ id: "fresh", reviewBy: "2027-01-10" }),
    ]);

    const result = picked(selectCoverage(catalogue, [], NOW));

    expect(result.entryId).toBe("fresh");
    expect(result.rationale.skippedForReview).toEqual(["stale"]);
  });
});

describe("req-009 selection-policy: priority points", () => {
  it("req-009 priority: an all-high entry scores 90 priority points", () => {
    const catalogue = catalogueOf([entry({ risk: "high", traffic: "high", businessPriority: "high" })]);

    expect(rationaleOf(selectCoverage(catalogue, [], NOW)).priorityPoints).toBe(90);
  });

  it("req-009 priority: an all-low entry scores 30 priority points", () => {
    const catalogue = catalogueOf([entry({ risk: "low", traffic: "low", businessPriority: "low" })]);

    expect(rationaleOf(selectCoverage(catalogue, [], NOW)).priorityPoints).toBe(30);
  });
});

describe("req-009 selection-policy: staleness floor and cap", () => {
  it("req-009 staleness: a selection 59 minutes ago counts as 0 whole hours", () => {
    const catalogue = catalogueOf([entry()]);
    const latest = [selection("checkout", "desktop", "chromium", minutesBefore(59))];

    const rationale = rationaleOf(selectCoverage(catalogue, latest, NOW));

    expect(rationale.stalenessHours).toBe(0);
    expect(rationale.neverRun).toBe(false);
  });

  it("req-009 staleness: a selection 61 minutes ago counts as 1 whole hour", () => {
    const catalogue = catalogueOf([entry()]);
    const latest = [selection("checkout", "desktop", "chromium", minutesBefore(61))];

    const rationale = rationaleOf(selectCoverage(catalogue, latest, NOW));

    expect(rationale.stalenessHours).toBe(1);
    expect(rationale.neverRun).toBe(false);
  });

  it("req-009 staleness: a selection 500 hours ago is capped at 168", () => {
    expect(MAX_STALENESS_HOURS).toBe(168);
    const catalogue = catalogueOf([entry()]);
    const latest = [selection("checkout", "desktop", "chromium", hoursBefore(500))];

    const rationale = rationaleOf(selectCoverage(catalogue, latest, NOW));

    expect(rationale.stalenessHours).toBe(168);
    expect(rationale.neverRun).toBe(false);
  });

  it("req-009 staleness: a selectedAt in the future counts as 0 hours", () => {
    const catalogue = catalogueOf([entry()]);
    const future = new Date(Date.parse(NOW) + 2 * HOUR_MS).toISOString();
    const latest = [selection("checkout", "desktop", "chromium", future)];

    const rationale = rationaleOf(selectCoverage(catalogue, latest, NOW));

    expect(rationale.stalenessHours).toBe(0);
  });
});

describe("req-009 selection-policy: review dates and counts", () => {
  it("req-009 review: an entry whose reviewBy equals today is live", () => {
    const catalogue = catalogueOf([entry({ id: "due-today", reviewBy: "2026-12-21" })]);

    const result = picked(selectCoverage(catalogue, [], NOW));

    expect(result.entryId).toBe("due-today");
  });

  it("req-009 combinations: counts live entry x viewport x browser combinations and ignores stale entries", () => {
    const catalogue = catalogueOf([
      entry({ id: "live", viewports: ["mobile", "desktop"], browsers: ["chromium", "firefox"] }),
      entry({ id: "stale", reviewBy: "2026-12-01", viewports: ["mobile"], browsers: ["webkit"] }),
    ]);

    const rationale = rationaleOf(selectCoverage(catalogue, [], NOW));

    expect(rationale.combinations).toBe(4);
  });

  it("req-009 latest: rows for unknown entries are ignored", () => {
    const catalogue = catalogueOf([entry({ id: "checkout" })]);
    const latest = [selection("ghost", "desktop", "chromium", NOW)];

    const rationale = rationaleOf(selectCoverage(catalogue, latest, NOW));

    expect(rationale.neverRun).toBe(true);
    expect(rationale.stalenessHours).toBe(168);
  });
});

describe("req-009 selection-policy: output and inputs", () => {
  it("req-009 output: copies catalogueVersion from the catalogue", () => {
    const catalogue = catalogueOf([entry()], 7);

    expect(picked(selectCoverage(catalogue, [], NOW)).catalogueVersion).toBe(7);
  });

  it("req-009 output: the selected result and its rationale are frozen", () => {
    const catalogue = catalogueOf([entry()]);

    const result = selectCoverage(catalogue, [], NOW);

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(picked(result).rationale)).toBe(true);
  });

  it("req-009 inputs: the rule never mutates the catalogue or the latest rows", () => {
    const catalogue = catalogueOf([
      entry({ id: "alpha", viewports: ["mobile", "desktop"] }),
      entry({ id: "beta", reviewBy: "2026-12-20" }),
    ]);
    const latest = [selection("alpha", "mobile", "chromium", hoursBefore(3))];
    const catalogueBefore = JSON.stringify(catalogue);
    const latestBefore = JSON.stringify(latest);

    selectCoverage(catalogue, latest, NOW);

    expect(JSON.stringify(catalogue)).toBe(catalogueBefore);
    expect(JSON.stringify(latest)).toBe(latestBefore);
  });
});

describe("req-009 selection-policy: performance", () => {
  it("req-009 performance: 500 entries with 3 viewports and 3 browsers select in under 20 ms", () => {
    const viewports: Viewport[] = ["mobile", "tablet", "desktop"];
    const browsers: Browser[] = ["chromium", "firefox", "webkit"];
    const entries: CoverageEntry[] = [];
    for (let i = 0; i < 500; i += 1) {
      entries.push(entry({ id: `entry-${i}`, viewports, browsers }));
    }
    const catalogue = catalogueOf(entries);

    selectCoverage(catalogue, [], NOW);

    const start = performance.now();
    const result = selectCoverage(catalogue, [], NOW);
    const elapsedMs = performance.now() - start;

    expect(result.kind).toBe("selected");
    expect(rationaleOf(result).combinations).toBe(500 * 3 * 3);
    expect(elapsedMs).toBeLessThan(20);
  });
});
