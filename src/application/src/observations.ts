import {
  boundEvidence,
  DEFAULT_EVIDENCE_LIMITS,
  redactText,
  redactUrl,
  type RawEvidence,
} from "@ravintio/domain";
import type {
  Dependencies,
  Observation,
  RecordObservationCommand,
  RecordObservationOutcome,
  StoredArtefact,
} from "./ports.ts";

const BLANK_CORRELATION_ID_DETAIL = "correlationId must not be blank";
const FINISHED_BEFORE_STARTED_DETAIL = "finishedAt must not be before startedAt";
const INVALID_TIMESTAMP_DETAIL = "startedAt and finishedAt must be ISO-8601 timestamps";
const SCREENSHOT_MEDIA_TYPE = "image/png";

// Redacts text and URLs and keeps a running total of every redaction made.
function countingRedactor() {
  let total = 0;
  return {
    text(input: string): string {
      const result = redactText(input);
      total += result.redactions;
      return result.value;
    },
    url(input: string): string {
      const result = redactUrl(input);
      total += result.redactions;
      return result.value;
    },
    total: () => total,
  };
}

export async function recordObservation(
  deps: Pick<Dependencies, "ids" | "evidence" | "observations">,
  command: RecordObservationCommand,
): Promise<RecordObservationOutcome> {
  const { raw, selection, correlationId } = command;
  if (correlationId.trim() === "") {
    return Object.freeze({ kind: "invalid-command", detail: BLANK_CORRELATION_ID_DETAIL });
  }
  const startedAt = Date.parse(raw.startedAt);
  const finishedAt = Date.parse(raw.finishedAt);
  if (Number.isNaN(startedAt) || Number.isNaN(finishedAt)) {
    return Object.freeze({ kind: "invalid-command", detail: INVALID_TIMESTAMP_DETAIL });
  }
  if (finishedAt < startedAt) {
    return Object.freeze({ kind: "invalid-command", detail: FINISHED_BEFORE_STARTED_DETAIL });
  }

  // Redact before bounding, so the stored text and URLs never carry the original values.
  const redact = countingRedactor();
  const startUrl = redact.url(raw.startUrl);
  const redacted: RawEvidence = {
    console: raw.console.map((message) => ({ level: message.level, text: redact.text(message.text) })),
    pageErrors: raw.pageErrors.map((message) => redact.text(message)),
    failedRequests: raw.failedRequests.map((request) => ({
      method: request.method,
      url: redact.url(request.url),
      status: request.status,
    })),
    blockedRequests: raw.blockedRequests.map((request) => ({ method: request.method, url: redact.url(request.url) })),
    screenshot: raw.screenshot,
  };

  const bounded = boundEvidence(redacted, DEFAULT_EVIDENCE_LIMITS);

  const artefacts: StoredArtefact[] = [];
  if (bounded.screenshot !== null) {
    const stored = await deps.evidence.put(bounded.screenshot, SCREENSHOT_MEDIA_TYPE);
    artefacts.push(
      Object.freeze({
        kind: "screenshot",
        sha256: stored.sha256,
        bytes: stored.bytes,
        mediaType: SCREENSHOT_MEDIA_TYPE,
      }),
    );
  }

  const observation: Observation = Object.freeze({
    id: deps.ids.next(),
    selectionId: selection.id,
    entryId: selection.entryId,
    viewport: selection.viewport,
    browser: selection.browser,
    catalogueVersion: selection.catalogueVersion,
    startUrl,
    outcome: raw.outcome,
    startedAt: raw.startedAt,
    finishedAt: raw.finishedAt,
    environment: raw.environment,
    evidence: bounded.evidence,
    artefacts: Object.freeze(artefacts),
    redactions: redact.total(),
    dropped: bounded.dropped,
    correlationId,
  });

  await deps.observations.record(observation);
  return Object.freeze({ kind: "recorded", observation });
}
