import { redactUrl } from "@ravintio/domain";
import { SECURITY_EVENT_LIMIT, securityEventSubject } from "./security-events.ts";
import type { Dependencies, JourneyRequest, RawJourney, SecurityEvent, TelemetryAttributes, TelemetryValue } from "./ports.ts";

export const SPAN_NAMES = Object.freeze([
  "worker.step", "worker.control", "finding.transition", "model.call", "browser.session", "worker.prune", "security.prune",
] as const);
export type SpanName = (typeof SPAN_NAMES)[number];

export const COUNTER_NAMES = Object.freeze([
  "ravintio.worker.steps",
  "ravintio.worker.controls",
  "ravintio.finding.transitions",
  "ravintio.model.calls",
  "ravintio.model.tokens",
  "ravintio.model.spend_denials",
  "ravintio.browser.sessions",
  "ravintio.browser.blocked_requests",
  "ravintio.security.events",
  "ravintio.security.suppressed_events",
  "ravintio.security.events_pruned",
  "ravintio.worker.checkpoints.pruned",
] as const);
export type CounterName = (typeof COUNTER_NAMES)[number];

// Duration is in milliseconds, cost in USD.
export const HISTOGRAM_NAMES = Object.freeze(["ravintio.worker.step.duration", "ravintio.model.cost"] as const);
export type HistogramName = (typeof HISTOGRAM_NAMES)[number];

export const TELEMETRY_ATTRIBUTE_KEYS = Object.freeze([
  "correlation.id", "worker.id", "worker.step", "worker.state", "worker.command", "checkpoint.id", "replay.of",
  "outcome", "finding.id", "finding.from", "finding.to", "actor.role", "prompt.id", "prompt.version",
  "model.provider", "model.id", "failure.category", "token.kind", "browser.name", "viewport.name",
  "journey.entry", "security.kind", "error.type",
] as const);

const MAX_STRING_LENGTH = 128;
const SAFE_STRING = /^[A-Za-z0-9._:/@+-]*$/;

function isSafeValue(value: unknown): value is TelemetryValue {
  if (typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  return typeof value === "string" && value.length <= MAX_STRING_LENGTH && SAFE_STRING.test(value);
}

// Keeps allowlisted keys with safe values only, so free text never reaches a signal.
export function telemetryAttributes(input: Readonly<Record<string, unknown>>): TelemetryAttributes {
  const kept: Record<string, TelemetryValue> = {};
  for (const key of TELEMETRY_ATTRIBUTE_KEYS) {
    const value = input[key];
    if (isSafeValue(value)) kept[key] = value;
  }
  return kept;
}

const MINUTE_MS = 60_000;

// Stores the event unless its subject already holds the limit in the window. A dropped event still counts.
export async function recordSecurityEvent(deps: Dependencies, event: SecurityEvent): Promise<void> {
  const safe = event.kind === "blocked-request" ? { ...event, url: redactUrl(event.url).value } : event;
  const subject = securityEventSubject(safe);
  const since = new Date(Date.parse(deps.clock.now()) - SECURITY_EVENT_LIMIT.windowMinutes * MINUTE_MS).toISOString();
  const attributes = telemetryAttributes({ "security.kind": event.kind });
  if ((await deps.security.countSince(subject, since)) >= SECURITY_EVENT_LIMIT.maxPerSubject) {
    deps.telemetry.count("ravintio.security.suppressed_events", 1, attributes);
    return;
  }
  await deps.security.record(safe, subject);
  deps.telemetry.count("ravintio.security.events", 1, attributes);
}

export async function runJourney(deps: Dependencies, request: JourneyRequest, correlationId: string): Promise<RawJourney> {
  const attributes = {
    "browser.name": request.browser,
    "viewport.name": request.viewport,
    "journey.entry": request.entry.id,
    "correlation.id": correlationId,
  };
  return deps.telemetry.span("browser.session", telemetryAttributes(attributes), async (span) => {
    const raw = await deps.journeys.run(request);
    span.set(telemetryAttributes({ outcome: raw.outcome }));
    const counted = telemetryAttributes({ ...attributes, outcome: raw.outcome });
    deps.telemetry.count("ravintio.browser.sessions", 1, counted);
    deps.telemetry.count("ravintio.browser.blocked_requests", raw.blockedRequests.length, counted);
    return raw;
  });
}
