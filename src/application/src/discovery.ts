import { VIEWPORT_SIZES, extractSignals, redactUrl } from "@ravintio/domain";
import type { Catalogue } from "@ravintio/domain";
import { selectNextCoverage } from "./coverage.ts";
import { recordCandidate } from "./record-candidate.ts";
import { recordObservation } from "./observations.ts";
import type { CoverageSelection, Dependencies, Observation, RawJourney } from "./ports.ts";
import { recordSecurityEvent, runJourney } from "./telemetry.ts";

export const DEFAULT_JOURNEY_TIMEOUT_MS = 30_000;
const MIN_TIMEOUT_MS = 1_000;
const MAX_TIMEOUT_MS = 120_000;
const UNSUPPORTED_BROWSER_LOCALE = "en-GB";
const TIMEOUT_RANGE_DETAIL = `timeoutMs must be an integer from ${MIN_TIMEOUT_MS} to ${MAX_TIMEOUT_MS}`;
const DEFAULT_ACTOR_ID = "discovery-worker";

export type RunDiscoveryCommand = {
  readonly catalogue: Catalogue;
  readonly correlationId: string;
  readonly timeoutMs?: number;
  readonly actorId?: string;
};

export type RunDiscoveryOutcome =
  | {
      readonly kind: "observed";
      readonly selection: CoverageSelection;
      readonly observation: Observation;
      readonly candidates: readonly string[];
    }
  | { readonly kind: "none"; readonly reason: "no-live-entries" }
  | { readonly kind: "invalid-command"; readonly detail: string };

export async function runDiscovery(deps: Dependencies, command: RunDiscoveryCommand): Promise<RunDiscoveryOutcome> {
  const timeoutMs = command.timeoutMs ?? DEFAULT_JOURNEY_TIMEOUT_MS;
  if (!isValidTimeout(timeoutMs)) return { kind: "invalid-command", detail: TIMEOUT_RANGE_DETAIL };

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

  const raw =
    selection.browser === "chromium"
      ? await runJourney(
          deps,
          { entry, viewport: selection.viewport, browser: selection.browser, startUrl, timeoutMs },
          command.correlationId,
        )
      : unsupportedBrowserJourney(deps, selection, startUrl);

  await recordBlockedRequests(deps, raw, selection, command.correlationId);
  const recorded = await recordObservation(deps, { selection, raw, correlationId: command.correlationId });
  if (recorded.kind === "invalid-command") return recorded;
  const candidates = await recordSignals(deps, recorded.observation, {
    correlationId: command.correlationId,
    actorId: command.actorId ?? DEFAULT_ACTOR_ID,
  });
  return { kind: "observed", selection, observation: recorded.observation, candidates };
}

// Each signal of the stored observation becomes one Candidate finding, in signal order.
// A signal whose Candidate is not committed is skipped and its id is left out.
async function recordSignals(
  deps: Dependencies,
  observation: Observation,
  attribution: { readonly correlationId: string; readonly actorId: string },
): Promise<string[]> {
  const { correlationId, actorId } = attribution;
  const { signals } = extractSignals({
    outcome: observation.outcome,
    evidence: observation.evidence,
    startUrl: observation.startUrl,
  });
  const findingIds: string[] = [];
  for (const [index, signal] of signals.entries()) {
    const outcome = await recordCandidate(deps, {
      idempotencyKey: `candidate:${observation.id}:${index}`,
      actorId,
      role: "discovery",
      correlationId,
      reason: `${signal.category} signal from observation ${observation.id}`,
      evidenceRefs: [`observation:${observation.id}`],
    });
    if (outcome.kind !== "committed") continue;
    const findingId = outcome.finding.id;
    await deps.signals.record({
      findingId,
      observationId: observation.id,
      entryId: observation.entryId,
      viewport: observation.viewport,
      browser: observation.browser,
      category: signal.category,
      message: signal.message,
      url: signal.url,
      recordedAt: deps.clock.now(),
    });
    findingIds.push(findingId);
  }
  return findingIds;
}

function isValidTimeout(timeoutMs: number): boolean {
  return Number.isInteger(timeoutMs) && timeoutMs >= MIN_TIMEOUT_MS && timeoutMs <= MAX_TIMEOUT_MS;
}

// A browser other than Chromium is recorded without a run, so the runner is never called for it.
function unsupportedBrowserJourney(deps: Dependencies, selection: CoverageSelection, startUrl: string): RawJourney {
  const now = deps.clock.now();
  return {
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
      locale: UNSUPPORTED_BROWSER_LOCALE,
    },
  };
}

async function recordBlockedRequests(
  deps: Dependencies,
  raw: RawJourney,
  selection: CoverageSelection,
  correlationId: string,
): Promise<void> {
  for (const blocked of raw.blockedRequests) {
    await recordSecurityEvent(deps, {
      kind: "blocked-request",
      occurredAt: deps.clock.now(),
      entryId: selection.entryId,
      selectionId: selection.id,
      method: blocked.method,
      url: redactUrl(blocked.url).value,
      correlationId,
    });
  }
}
