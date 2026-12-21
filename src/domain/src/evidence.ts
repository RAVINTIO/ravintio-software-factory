// req-012: pure bounding of raw journey evidence. Imports types only.

export const JOURNEY_OUTCOMES = Object.freeze([
  "completed",
  "timeout",
  "navigation-failed",
  "page-crashed",
  "unsupported-browser",
] as const);
export type JourneyOutcome = (typeof JOURNEY_OUTCOMES)[number];

export type EvidenceLimits = {
  readonly maxItems: number;
  readonly maxTextLength: number;
  readonly maxScreenshotBytes: number;
};

export const DEFAULT_EVIDENCE_LIMITS: EvidenceLimits = Object.freeze({
  maxItems: 50,
  maxTextLength: 2048,
  maxScreenshotBytes: 2_000_000,
});

export type RawConsoleMessage = { readonly level: string; readonly text: string };
export type RawFailedRequest = { readonly method: string; readonly url: string; readonly status: number };
export type RawBlockedRequest = { readonly method: string; readonly url: string };
export type RawEvidence = {
  readonly console: readonly RawConsoleMessage[];
  readonly pageErrors: readonly string[];
  readonly failedRequests: readonly RawFailedRequest[];
  readonly blockedRequests: readonly RawBlockedRequest[];
  readonly screenshot: Uint8Array | null;
};

export type ConsoleEvidence = { readonly level: string; readonly text: string; readonly truncated: boolean };
export type PageErrorEvidence = { readonly message: string; readonly truncated: boolean };
export type FailedRequestEvidence = {
  readonly method: string;
  readonly url: string;
  readonly status: number;
  readonly truncated: boolean;
};
export type BlockedRequestEvidence = { readonly method: string; readonly url: string; readonly truncated: boolean };
export type Evidence = {
  readonly console: readonly ConsoleEvidence[];
  readonly pageErrors: readonly PageErrorEvidence[];
  readonly failedRequests: readonly FailedRequestEvidence[];
  readonly blockedRequests: readonly BlockedRequestEvidence[];
};

export type DroppedCounts = {
  readonly console: number;
  readonly pageErrors: number;
  readonly failedRequests: number;
  readonly blockedRequests: number;
  readonly screenshots: number;
};

export type BoundedEvidence = {
  readonly evidence: Evidence;
  readonly screenshot: Uint8Array | null;
  readonly dropped: DroppedCounts;
};

type Cut = { readonly value: string; readonly truncated: boolean };

function cut(text: string, maxLength: number): Cut {
  return text.length > maxLength
    ? { value: text.slice(0, maxLength), truncated: true }
    : { value: text, truncated: false };
}

// Keeps the first maxItems items, mapped and frozen, and counts the rest as dropped.
function keep<T, U>(
  items: readonly T[],
  maxItems: number,
  map: (item: T) => U,
): { readonly kept: readonly U[]; readonly dropped: number } {
  return {
    kept: Object.freeze(items.slice(0, maxItems).map(map)),
    dropped: Math.max(0, items.length - maxItems),
  };
}

export function boundEvidence(raw: RawEvidence, limits: EvidenceLimits = DEFAULT_EVIDENCE_LIMITS): BoundedEvidence {
  const { maxItems, maxTextLength, maxScreenshotBytes } = limits;

  const consoleLines = keep(raw.console, maxItems, (message) => {
    const text = cut(message.text, maxTextLength);
    return Object.freeze({ level: message.level, text: text.value, truncated: text.truncated });
  });
  const pageErrors = keep(raw.pageErrors, maxItems, (message) => {
    const text = cut(message, maxTextLength);
    return Object.freeze({ message: text.value, truncated: text.truncated });
  });
  const failedRequests = keep(raw.failedRequests, maxItems, (request) => {
    const url = cut(request.url, maxTextLength);
    return Object.freeze({ method: request.method, url: url.value, status: request.status, truncated: url.truncated });
  });
  const blockedRequests = keep(raw.blockedRequests, maxItems, (request) => {
    const url = cut(request.url, maxTextLength);
    return Object.freeze({ method: request.method, url: url.value, truncated: url.truncated });
  });

  // A screenshot is all-or-nothing: an oversized one is dropped whole, never cut.
  const screenshotOverLimit = raw.screenshot !== null && raw.screenshot.byteLength > maxScreenshotBytes;

  return Object.freeze({
    evidence: Object.freeze({
      console: consoleLines.kept,
      pageErrors: pageErrors.kept,
      failedRequests: failedRequests.kept,
      blockedRequests: blockedRequests.kept,
    }),
    screenshot: screenshotOverLimit ? null : raw.screenshot,
    dropped: Object.freeze({
      console: consoleLines.dropped,
      pageErrors: pageErrors.dropped,
      failedRequests: failedRequests.dropped,
      blockedRequests: blockedRequests.dropped,
      screenshots: screenshotOverLimit ? 1 : 0,
    }),
  });
}
