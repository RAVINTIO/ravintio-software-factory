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

type ConsoleLine = Evidence["console"][number];

// Each failing journey outcome yields one signal, using the outcome name as its message.
type OutcomeSignalRule = { readonly category: SignalCategory; readonly message: string };
const OUTCOME_SIGNAL_RULES: Readonly<Partial<Record<JourneyOutcome, OutcomeSignalRule>>> = Object.freeze({
  "page-crashed": { category: "page-crash", message: "page-crashed" },
  "navigation-failed": { category: "navigation-failure", message: "navigation-failed" },
  timeout: { category: "timeout", message: "timeout" },
});

// The browser also logs every failed sub-resource as a console error with this prefix. The request
// itself already produces a request signal, so the console copy is skipped to avoid double counting.
const RESOURCE_LOAD_CONSOLE_PREFIX = "Failed to load resource:";

// Status 0 means no response arrived at all. HTTP status ranges follow the design table.
const NO_RESPONSE_STATUS = 0;
const CLIENT_ERROR_STATUS_MIN = 400;
const CLIENT_ERROR_STATUS_MAX = 499;
const SERVER_ERROR_STATUS_MIN = 500;
const SERVER_ERROR_STATUS_MAX = 599;

// Maps one failed request to its signal. Any other status is not a failure here and yields null.
function requestSignal(url: string, status: number): Signal | null {
  if (status === NO_RESPONSE_STATUS) return { category: "request-failure", message: "request failed", url };
  if (status >= CLIENT_ERROR_STATUS_MIN && status <= CLIENT_ERROR_STATUS_MAX) {
    return { category: "client-error", message: `status ${status}`, url };
  }
  if (status >= SERVER_ERROR_STATUS_MIN && status <= SERVER_ERROR_STATUS_MAX) {
    return { category: "server-error", message: `status ${status}`, url };
  }
  return null;
}

function isReportableConsoleError(line: ConsoleLine): boolean {
  return line.level === "error" && !line.text.startsWith(RESOURCE_LOAD_CONSOLE_PREFIX);
}

function freezeSignal(signal: Signal): Signal {
  return Object.freeze({ ...signal });
}

// Collects candidates in design order, keeps the first limit, and counts the rest as dropped.
export function extractSignals(
  input: { readonly outcome: JourneyOutcome; readonly evidence: Evidence; readonly startUrl: string },
  limit: number = MAX_SIGNALS_PER_OBSERVATION,
): SignalExtraction {
  const { outcome, evidence, startUrl } = input;
  const candidates: Signal[] = [];

  const outcomeRule = OUTCOME_SIGNAL_RULES[outcome];
  if (outcomeRule !== undefined) candidates.push({ ...outcomeRule, url: startUrl });

  for (const error of evidence.pageErrors) {
    candidates.push({ category: "page-error", message: error.message, url: startUrl });
  }

  for (const request of evidence.failedRequests) {
    const signal = requestSignal(request.url, request.status);
    if (signal !== null) candidates.push(signal);
  }

  for (const line of evidence.console) {
    if (isReportableConsoleError(line)) {
      candidates.push({ category: "console-error", message: line.text, url: startUrl });
    }
  }

  return Object.freeze({
    signals: Object.freeze(candidates.slice(0, limit).map(freezeSignal)),
    dropped: Math.max(0, candidates.length - limit),
  });
}

// Route segment shapes. The anchors matter: each rule judges one whole path segment, not a substring.
const DIGIT_SEGMENT = /^\d+$/;
const UUID_SEGMENT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX_SEGMENT = /^[0-9a-f]{16,}$/;

// Digits are checked first, so an all-digit run of 16 or more characters is an id (:n), not a hash.
function segmentToken(segment: string): string {
  if (DIGIT_SEGMENT.test(segment)) return ":n";
  if (UUID_SEGMENT.test(segment)) return ":uuid";
  if (HEX_SEGMENT.test(segment)) return ":hex";
  return segment;
}

const INVALID_ROUTE = ":invalid";

export function normaliseRoute(url: string): string {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return INVALID_ROUTE;
  }

  // Lower-case and drop one trailing slash, but keep "/" itself as the root path.
  let path = pathname.toLowerCase();
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);

  return path.split("/").map(segmentToken).join("/");
}

// Free-form text patterns, applied in this order. URLs and UUIDs run first so the hex and digit
// rules do not split them into pieces. Hex runs run before digit runs, so a digit-only run of 8 or
// more becomes <hex>.
const URL_IN_TEXT = /https?:\/\/[^\s"'<>]+/gi;
const UUID_IN_TEXT = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const HEX_IN_TEXT = /\b(?=[0-9a-f]*\d)[0-9a-f]{8,}\b/gi;
const QUOTED_IN_TEXT = /'[^']*'|"[^"]*"/g;
const DIGITS_IN_TEXT = /\d+/g;

const MESSAGE_REWRITES: ReadonlyArray<readonly [RegExp, string]> = [
  [URL_IN_TEXT, "<url>"],
  [UUID_IN_TEXT, "<uuid>"],
  [HEX_IN_TEXT, "<hex>"],
  [QUOTED_IN_TEXT, "<str>"],
  [DIGITS_IN_TEXT, "<n>"],
];
const MESSAGE_MAX_LENGTH = 200;
const WHITESPACE_RUN = /\s+/g;

export function normaliseMessage(text: string): string {
  const rewritten = MESSAGE_REWRITES.reduce((current, [pattern, token]) => current.replace(pattern, token), text);

  return rewritten.toLowerCase().replace(WHITESPACE_RUN, " ").trim().slice(0, MESSAGE_MAX_LENGTH);
}

// Only page and console text is free-form. Messages of other categories are fixed strings and pass through.
const FREE_FORM_MESSAGE_CATEGORIES: ReadonlySet<SignalCategory> = new Set<SignalCategory>([
  "page-error",
  "console-error",
]);

export function normaliseSignal(signal: Signal): NormalisedSignal {
  const route = normaliseRoute(signal.url);
  const message = FREE_FORM_MESSAGE_CATEGORIES.has(signal.category)
    ? normaliseMessage(signal.message)
    : signal.message;
  return Object.freeze({ category: signal.category, route, message });
}

// The dedup key is hashed from this basis in application code. Field order is part of the key contract.
export function dedupBasis(entryId: string, normalised: NormalisedSignal): string {
  return [DEDUP_KEY_VERSION, entryId, normalised.category, normalised.route, normalised.message].join("|");
}
