import { VIEWPORT_SIZES, redactUrl } from "@ravintio/domain";
import type { Catalogue } from "@ravintio/domain";
import { selectNextCoverage } from "./coverage.ts";
import { recordObservation } from "./observations.ts";
import type { CoverageSelection, Dependencies, Observation, RawJourney } from "./ports.ts";

export const DEFAULT_JOURNEY_TIMEOUT_MS = 30_000;
const MIN_TIMEOUT_MS = 1_000;
const MAX_TIMEOUT_MS = 120_000;

export type RunDiscoveryCommand = {
  readonly catalogue: Catalogue;
  readonly correlationId: string;
  readonly timeoutMs?: number;
};

export type RunDiscoveryOutcome =
  | { readonly kind: "observed"; readonly selection: CoverageSelection; readonly observation: Observation }
  | { readonly kind: "none"; readonly reason: "no-live-entries" }
  | { readonly kind: "invalid-command"; readonly detail: string };

export async function runDiscovery(deps: Dependencies, command: RunDiscoveryCommand): Promise<RunDiscoveryOutcome> {
  const timeoutMs = command.timeoutMs ?? DEFAULT_JOURNEY_TIMEOUT_MS;
  if (!Number.isInteger(timeoutMs) || timeoutMs < MIN_TIMEOUT_MS || timeoutMs > MAX_TIMEOUT_MS) {
    return { kind: "invalid-command", detail: "timeoutMs must be an integer from 1000 to 120000" };
  }

  const selected = await selectNextCoverage(deps, {
    catalogue: command.catalogue,
    correlationId: command.correlationId,
  });
  if (selected.kind !== "selected") return selected;
  const { selection } = selected;

  const entry = command.catalogue.entries.find((e) => e.id === selection.entryId);
  const host = entry?.allowedHosts[0];
  if (entry === undefined || host === undefined) {
    return { kind: "invalid-command", detail: `catalogue entry ${selection.entryId} has no allowed host` };
  }
  const startUrl = `https://${host}${entry.startRoute}`;

  let raw: RawJourney;
  if (selection.browser !== "chromium") {
    const now = deps.clock.now();
    raw = {
      outcome: "unsupported-browser",
      startUrl,
      startedAt: now,
      finishedAt: now,
      console: [],
      pageErrors: [],
      failedRequests: [],
      blockedRequests: [],
      screenshot: null,
      environment: {
        browserName: selection.browser,
        browserVersion: "",
        viewport: VIEWPORT_SIZES[selection.viewport],
        locale: "en-GB",
      },
    };
  } else {
    raw = await deps.journeys.run({
      entry,
      viewport: selection.viewport,
      browser: selection.browser,
      startUrl,
      timeoutMs,
    });
  }

  for (const blocked of raw.blockedRequests) {
    await deps.security.record({
      kind: "blocked-request",
      occurredAt: deps.clock.now(),
      entryId: selection.entryId,
      selectionId: selection.id,
      method: blocked.method,
      url: redactUrl(blocked.url).value,
      correlationId: command.correlationId,
    });
  }

  const recorded = await recordObservation(deps, { selection, raw, correlationId: command.correlationId });
  if (recorded.kind === "invalid-command") return recorded;
  return { kind: "observed", selection, observation: recorded.observation };
}
