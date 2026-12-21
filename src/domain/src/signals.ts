// req-014: pure signal extraction from journey evidence, route and message normalisation, dedup key basis.
// Imports types only from evidence.ts.
import type { Evidence, JourneyOutcome } from "./evidence.ts";

export const SIGNAL_CATEGORIES = Object.freeze([
  "page-crash",
  "navigation-failure",
  "timeout",
  "page-error",
  "server-error",
  "client-error",
  "request-failure",
  "console-error",
] as const);
export type SignalCategory = (typeof SIGNAL_CATEGORIES)[number];

export const MAX_SIGNALS_PER_OBSERVATION = 20;
export const DEDUP_KEY_VERSION = "dedup/v1";

export type Signal = { readonly category: SignalCategory; readonly message: string; readonly url: string };
export type NormalisedSignal = { readonly category: SignalCategory; readonly route: string; readonly message: string };

export type SignalExtraction = { readonly signals: readonly Signal[]; readonly dropped: number };

const OUTCOME_SIGNALS: Readonly<Partial<Record<JourneyOutcome, { category: SignalCategory; message: string }>>> =
  Object.freeze({
    "page-crashed": { category: "page-crash", message: "page-crashed" },
    "navigation-failed": { category: "navigation-failure", message: "navigation-failed" },
    timeout: { category: "timeout", message: "timeout" },
  });

const CONSOLE_RESOURCE_PREFIX = "Failed to load resource:";

function requestSignal(url: string, status: number): Signal | null {
  if (status === 0) return { category: "request-failure", message: "request failed", url };
  if (status >= 400 && status <= 499) return { category: "client-error", message: `status ${status}`, url };
  if (status >= 500 && status <= 599) return { category: "server-error", message: `status ${status}`, url };
  return null;
}

// Collects candidates in design order, keeps the first limit, and counts the rest as dropped.
export function extractSignals(
  input: { readonly outcome: JourneyOutcome; readonly evidence: Evidence; readonly startUrl: string },
  limit: number = MAX_SIGNALS_PER_OBSERVATION,
): SignalExtraction {
  const { outcome, evidence, startUrl } = input;
  const candidates: Signal[] = [];

  const outcomeSignal = OUTCOME_SIGNALS[outcome];
  if (outcomeSignal !== undefined) candidates.push({ ...outcomeSignal, url: startUrl });

  for (const error of evidence.pageErrors) {
    candidates.push({ category: "page-error", message: error.message, url: startUrl });
  }

  for (const request of evidence.failedRequests) {
    const signal = requestSignal(request.url, request.status);
    if (signal !== null) candidates.push(signal);
  }

  for (const line of evidence.console) {
    if (line.level === "error" && !line.text.startsWith(CONSOLE_RESOURCE_PREFIX)) {
      candidates.push({ category: "console-error", message: line.text, url: startUrl });
    }
  }

  return Object.freeze({
    signals: Object.freeze(candidates.slice(0, limit).map((signal) => Object.freeze({ ...signal }))),
    dropped: Math.max(0, candidates.length - limit),
  });
}

const DIGIT_SEGMENT = /^\d+$/;
const UUID_SEGMENT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX_SEGMENT = /^[0-9a-f]{16,}$/;

export function normaliseRoute(url: string): string {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return ":invalid";
  }

  let path = pathname.toLowerCase();
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);

  return path
    .split("/")
    .map((segment) => {
      if (DIGIT_SEGMENT.test(segment)) return ":n";
      if (UUID_SEGMENT.test(segment)) return ":uuid";
      if (HEX_SEGMENT.test(segment)) return ":hex";
      return segment;
    })
    .join("/");
}

const URL_IN_TEXT = /https?:\/\/[^\s"'<>]+/gi;
const UUID_IN_TEXT = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const HEX_IN_TEXT = /\b(?=[0-9a-f]*\d)[0-9a-f]{8,}\b/gi;
const QUOTED_IN_TEXT = /'[^']*'|"[^"]*"/g;
const DIGITS_IN_TEXT = /\d+/g;
const MESSAGE_MAX_LENGTH = 200;

export function normaliseMessage(text: string): string {
  const replaced = text
    .replace(URL_IN_TEXT, "<url>")
    .replace(UUID_IN_TEXT, "<uuid>")
    .replace(HEX_IN_TEXT, "<hex>")
    .replace(QUOTED_IN_TEXT, "<str>")
    .replace(DIGITS_IN_TEXT, "<n>");

  return replaced.toLowerCase().replace(/\s+/g, " ").trim().slice(0, MESSAGE_MAX_LENGTH);
}

export function normaliseSignal(signal: Signal): NormalisedSignal {
  const route = normaliseRoute(signal.url);
  const message =
    signal.category === "page-error" || signal.category === "console-error"
      ? normaliseMessage(signal.message)
      : signal.message;
  return Object.freeze({ category: signal.category, route, message });
}

export function dedupBasis(entryId: string, normalised: NormalisedSignal): string {
  return [DEDUP_KEY_VERSION, entryId, normalised.category, normalised.route, normalised.message].join("|");
}
