// REGRESSION-CANDIDATE: covers boundEvidence item and text limits, screenshot drop, drop counts, frozen output, no input mutation, and DEFAULT_EVIDENCE_LIMITS and JOURNEY_OUTCOMES values, tagged for human review
import { describe, expect, it } from "vitest";
import {
  boundEvidence,
  DEFAULT_EVIDENCE_LIMITS,
  JOURNEY_OUTCOMES,
  type RawEvidence,
} from "../src/index.ts";

const TWO_MEGABYTES = 2_000_000;

function emptyRaw(overrides: Partial<RawEvidence> = {}): RawEvidence {
  return {
    console: [],
    pageErrors: [],
    failedRequests: [],
    blockedRequests: [],
    screenshot: null,
    ...overrides,
  };
}

const consoleLines = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ level: "error", text: `line ${index}` }));
const pageErrors = (count: number) => Array.from({ length: count }, (_, index) => `error ${index}`);
const failedRequests = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ method: "GET", url: `https://shop.example.com/${index}`, status: 500 }));
const blockedRequests = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ method: "GET", url: `https://ads.example.net/${index}` }));

const textOf = (length: number): string => "x".repeat(length);

describe("req-012 evidence bounds: AC-1 each list keeps its first 50 items", () => {
  it.each([50, 51, 60])("req-012 keeps 50 console lines of %i and counts the rest as dropped", (count) => {
    const result = boundEvidence(emptyRaw({ console: consoleLines(count) }));

    expect(result.evidence.console).toHaveLength(50);
    expect(result.evidence.console[0]).toEqual({ level: "error", text: "line 0", truncated: false });
    expect(result.dropped.console).toBe(Math.max(0, count - 50));
  });

  it.each([50, 51, 60])("req-012 keeps %i page errors up to 50 and counts the rest", (count) => {
    const result = boundEvidence(emptyRaw({ pageErrors: pageErrors(count) }));

    expect(result.evidence.pageErrors).toHaveLength(Math.min(count, 50));
    expect(result.dropped.pageErrors).toBe(Math.max(0, count - 50));
  });

  it.each([50, 51, 60])("req-012 keeps %i failed requests up to 50 and counts the rest", (count) => {
    const result = boundEvidence(emptyRaw({ failedRequests: failedRequests(count) }));

    expect(result.evidence.failedRequests).toHaveLength(Math.min(count, 50));
    expect(result.dropped.failedRequests).toBe(Math.max(0, count - 50));
  });

  it.each([50, 51, 60])("req-012 keeps %i blocked requests up to 50 and counts the rest", (count) => {
    const result = boundEvidence(emptyRaw({ blockedRequests: blockedRequests(count) }));

    expect(result.evidence.blockedRequests).toHaveLength(Math.min(count, 50));
    expect(result.dropped.blockedRequests).toBe(Math.max(0, count - 50));
  });
});

describe("req-012 evidence bounds: AC-2 text and URLs are cut at 2,048 characters", () => {
  it("req-012 a page error of exactly 2,048 characters is kept whole and not marked truncated", () => {
    const result = boundEvidence(emptyRaw({ pageErrors: [textOf(2048)] }));

    expect(result.evidence.pageErrors[0]).toEqual({ message: textOf(2048), truncated: false });
  });

  it("req-012 a page error of 2,049 characters is cut to 2,048 and marked truncated", () => {
    const result = boundEvidence(emptyRaw({ pageErrors: [textOf(2049)] }));

    expect(result.evidence.pageErrors[0]).toEqual({ message: textOf(2048), truncated: true });
  });

  it("req-012 a console text of 2,049 characters is cut and marked truncated, keeping its level", () => {
    const result = boundEvidence(emptyRaw({ console: [{ level: "warning", text: textOf(2049) }] }));

    expect(result.evidence.console[0]).toEqual({ level: "warning", text: textOf(2048), truncated: true });
  });

  it("req-012 a failed request URL over 2,048 characters is cut and marked truncated, keeping method and status", () => {
    const longUrl = `https://shop.example.com/${textOf(2049 - "https://shop.example.com/".length)}`;
    expect(longUrl).toHaveLength(2049);

    const result = boundEvidence(emptyRaw({ failedRequests: [{ method: "POST", url: longUrl, status: 502 }] }));

    expect(result.evidence.failedRequests[0]).toEqual({
      method: "POST",
      url: longUrl.slice(0, 2048),
      status: 502,
      truncated: true,
    });
  });

  it("req-012 a blocked request URL over 2,048 characters is cut and marked truncated", () => {
    const longUrl = `https://ads.example.net/${textOf(2100)}`;

    const result = boundEvidence(emptyRaw({ blockedRequests: [{ method: "GET", url: longUrl }] }));

    expect(result.evidence.blockedRequests[0]).toEqual({
      method: "GET",
      url: longUrl.slice(0, 2048),
      truncated: true,
    });
  });

  it("req-012 items within the limits are marked truncated false", () => {
    const result = boundEvidence(
      emptyRaw({
        failedRequests: [{ method: "GET", url: "https://shop.example.com/", status: 404 }],
        blockedRequests: [{ method: "GET", url: "https://ads.example.net/" }],
      }),
    );

    expect(result.evidence.failedRequests[0]?.truncated).toBe(false);
    expect(result.evidence.blockedRequests[0]?.truncated).toBe(false);
  });
});

describe("req-012 evidence bounds: AC-3 screenshots over 2,000,000 bytes are dropped", () => {
  it("req-012 a screenshot of exactly 2,000,000 bytes is kept and not counted as dropped", () => {
    const bytes = new Uint8Array(TWO_MEGABYTES);

    const result = boundEvidence(emptyRaw({ screenshot: bytes }));

    expect(result.screenshot).toBe(bytes);
    expect(result.screenshot?.byteLength).toBe(TWO_MEGABYTES);
    expect(result.dropped.screenshots).toBe(0);
  });

  it("req-012 a screenshot of 2,000,001 bytes is dropped and counted", () => {
    const result = boundEvidence(emptyRaw({ screenshot: new Uint8Array(TWO_MEGABYTES + 1) }));

    expect(result.screenshot).toBeNull();
    expect(result.dropped.screenshots).toBe(1);
  });

  it("req-012 a null screenshot stays null with no screenshot dropped", () => {
    const result = boundEvidence(emptyRaw({ screenshot: null }));

    expect(result.screenshot).toBeNull();
    expect(result.dropped).toEqual({
      console: 0,
      pageErrors: 0,
      failedRequests: 0,
      blockedRequests: 0,
      screenshots: 0,
    });
  });
});

describe("req-012 evidence bounds: AC-4 custom limits replace the defaults", () => {
  it("req-012 custom limits cap items, text length and screenshot bytes", () => {
    const result = boundEvidence(
      emptyRaw({
        console: consoleLines(4),
        pageErrors: [textOf(9)],
        screenshot: new Uint8Array(4),
      }),
      { maxItems: 2, maxTextLength: 5, maxScreenshotBytes: 3 },
    );

    expect(result.evidence.console).toHaveLength(2);
    expect(result.dropped.console).toBe(2);
    expect(result.evidence.pageErrors[0]).toEqual({ message: "xxxxx", truncated: true });
    expect(result.screenshot).toBeNull();
    expect(result.dropped.screenshots).toBe(1);
  });
});

describe("req-012 evidence bounds: AC-5 output is frozen and the input is not mutated", () => {
  it("req-012 the bounded result and its nested lists and items are frozen", () => {
    const result = boundEvidence(
      emptyRaw({
        console: consoleLines(1),
        pageErrors: [textOf(3000)],
        failedRequests: failedRequests(1),
        blockedRequests: blockedRequests(1),
      }),
    );

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.evidence)).toBe(true);
    expect(Object.isFrozen(result.evidence.console)).toBe(true);
    expect(Object.isFrozen(result.evidence.console[0])).toBe(true);
    expect(Object.isFrozen(result.evidence.pageErrors[0])).toBe(true);
    expect(Object.isFrozen(result.dropped)).toBe(true);
  });

  it("req-012 boundEvidence does not mutate the raw input", () => {
    const raw = emptyRaw({
      console: consoleLines(60),
      pageErrors: [textOf(3000)],
      failedRequests: failedRequests(51),
      screenshot: new Uint8Array(2_000_001),
    });
    const before = structuredClone({ ...raw, screenshot: null });
    const screenshotLength = raw.screenshot?.byteLength;

    boundEvidence(raw);

    expect({ ...raw, screenshot: null }).toEqual(before);
    expect(raw.console).toHaveLength(60);
    expect(raw.pageErrors[0]).toHaveLength(3000);
    expect(raw.screenshot?.byteLength).toBe(screenshotLength);
  });
});

describe("req-012 evidence bounds: AC-6 the defaults and journey outcomes", () => {
  it("req-012 DEFAULT_EVIDENCE_LIMITS holds the design table values and is frozen", () => {
    expect(DEFAULT_EVIDENCE_LIMITS).toEqual({
      maxItems: 50,
      maxTextLength: 2048,
      maxScreenshotBytes: 2_000_000,
    });
    expect(Object.isFrozen(DEFAULT_EVIDENCE_LIMITS)).toBe(true);
  });

  it("req-012 JOURNEY_OUTCOMES lists the five outcomes in order and is frozen", () => {
    expect([...JOURNEY_OUTCOMES]).toEqual([
      "completed",
      "timeout",
      "navigation-failed",
      "page-crashed",
      "unsupported-browser",
    ]);
    expect(Object.isFrozen(JOURNEY_OUTCOMES)).toBe(true);
  });
});
