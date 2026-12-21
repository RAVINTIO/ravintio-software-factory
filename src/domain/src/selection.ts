import type { Browser, Catalogue, CoverageEntry, Level, Viewport } from "./catalogue.ts";

export const MAX_STALENESS_HOURS = 168;

const HOUR_MS = 60 * 60 * 1000;
const POINTS_PER_LEVEL_SUM = 10;
const LEVEL_POINTS: Readonly<Record<Level, number>> = Object.freeze({ low: 1, medium: 2, high: 3 });

export type LatestSelection = {
  readonly entryId: string;
  readonly viewport: Viewport;
  readonly browser: Browser;
  readonly selectedAt: string;
};

export interface SelectionRationale {
  readonly score: number;
  readonly priorityPoints: number;
  readonly stalenessHours: number;
  readonly neverRun: boolean;
  readonly combinations: number;
  readonly skippedForReview: readonly string[];
}

export type CoverageSelectionDecision =
  | {
      readonly kind: "selected";
      readonly entryId: string;
      readonly viewport: Viewport;
      readonly browser: Browser;
      readonly catalogueVersion: number;
      readonly rationale: SelectionRationale;
    }
  | {
      readonly kind: "none";
      readonly reason: "no-live-entries";
      readonly skippedForReview: readonly string[];
    };

interface Candidate {
  readonly entryId: string;
  readonly viewport: Viewport;
  readonly browser: Browser;
  readonly score: number;
  readonly priorityPoints: number;
  readonly stalenessHours: number;
  readonly neverRun: boolean;
}

export function selectCoverage(
  catalogue: Catalogue,
  latest: readonly LatestSelection[],
  now: string,
): CoverageSelectionDecision {
  const today = now.slice(0, 10);
  const nowMs = Date.parse(now);
  const skippedForReview: string[] = [];
  const live: CoverageEntry[] = [];
  for (const entry of catalogue.entries) {
    if (entry.reviewBy >= today) {
      live.push(entry);
    } else {
      skippedForReview.push(entry.id);
    }
  }

  const lastSelectedMs = new Map<string, number>();
  for (const row of latest) {
    const key = `${row.entryId}|${row.viewport}|${row.browser}`;
    const at = Date.parse(row.selectedAt);
    const previous = lastSelectedMs.get(key);
    if (previous === undefined || at > previous) {
      lastSelectedMs.set(key, at);
    }
  }

  let best: Candidate | undefined;
  let combinations = 0;
  for (const entry of live) {
    const priorityPoints =
      POINTS_PER_LEVEL_SUM *
      (LEVEL_POINTS[entry.risk] + LEVEL_POINTS[entry.traffic] + LEVEL_POINTS[entry.businessPriority]);
    for (const viewport of entry.viewports) {
      for (const browser of entry.browsers) {
        combinations += 1;
        const lastSelected = lastSelectedMs.get(`${entry.id}|${viewport}|${browser}`);
        const neverRun = lastSelected === undefined;
        const stalenessHours = stalenessSince(lastSelected, nowMs);
        const candidate: Candidate = {
          entryId: entry.id,
          viewport,
          browser,
          score: priorityPoints + stalenessHours,
          priorityPoints,
          stalenessHours,
          neverRun,
        };
        if (best === undefined || beats(candidate, best)) {
          best = candidate;
        }
      }
    }
  }

  if (best === undefined) {
    return Object.freeze({
      kind: "none",
      reason: "no-live-entries",
      skippedForReview: Object.freeze(skippedForReview),
    });
  }

  const rationale: SelectionRationale = Object.freeze({
    score: best.score,
    priorityPoints: best.priorityPoints,
    stalenessHours: best.stalenessHours,
    neverRun: best.neverRun,
    combinations,
    skippedForReview: Object.freeze(skippedForReview),
  });
  return Object.freeze({
    kind: "selected",
    entryId: best.entryId,
    viewport: best.viewport,
    browser: best.browser,
    catalogueVersion: catalogue.version,
    rationale,
  });
}

function stalenessSince(lastSelectedMs: number | undefined, nowMs: number): number {
  if (lastSelectedMs === undefined) {
    return MAX_STALENESS_HOURS;
  }
  const wholeHours = Math.floor((nowMs - lastSelectedMs) / HOUR_MS);
  return Math.min(MAX_STALENESS_HOURS, Math.max(0, wholeHours));
}

function beats(a: Candidate, b: Candidate): boolean {
  if (a.score !== b.score) {
    return a.score > b.score;
  }
  if (a.entryId !== b.entryId) {
    return a.entryId < b.entryId;
  }
  if (a.viewport !== b.viewport) {
    return a.viewport < b.viewport;
  }
  return a.browser < b.browser;
}
