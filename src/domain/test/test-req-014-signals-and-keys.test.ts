// REGRESSION-CANDIDATE: covers signal extraction table, extraction order, the 20-signal cap, route and message normalisation, dedup key basis, frozen output and no input mutation, tagged for human review
import { describe, expect, it } from "vitest";
import {
  DEDUP_KEY_VERSION,
  MAX_SIGNALS_PER_OBSERVATION,
  SIGNAL_CATEGORIES,
  dedupBasis,
  extractSignals,
  normaliseMessage,
  normaliseRoute,
  normaliseSignal,
  type Evidence,
  type JourneyOutcome,
} from "../src/index.ts";

type EvidenceParts = {
  console?: { level: string; text: string }[];
  pageErrors?: string[];
  failedRequests?: { method?: string; url: string; status: number }[];
  blockedRequests?: { method?: string; url: string }[];
};

// Builds Evidence with every list present and truncated: false on each item.
function evidence(parts: EvidenceParts = {}): Evidence {
  return {
    console: (parts.console ?? []).map(({ level, text }) => ({ level, text, truncated: false })),
    pageErrors: (parts.pageErrors ?? []).map((message) => ({ message, truncated: false })),
    failedRequests: (parts.failedRequests ?? []).map(({ method = "GET", url, status }) => ({
      method,
      url,
      status,
      truncated: false,
    })),
    blockedRequests: (parts.blockedRequests ?? []).map(({ method = "GET", url }) => ({
      method,
      url,
      truncated: false,
    })),
  };
}

const START = "https://shop.example.com/checkout";

function extract(parts: EvidenceParts = {}, outcome: JourneyOutcome = "completed", limit?: number) {
  return extractSignals({ outcome, evidence: evidence(parts), startUrl: START }, limit);
}

const numbered = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => `${prefix} ${index}`);

describe("req-014", () => {
  describe("constants", () => {
    it("SIGNAL_CATEGORIES is the frozen eight-category list in declared order", () => {
      expect(SIGNAL_CATEGORIES).toEqual([
        "page-crash",
        "navigation-failure",
        "timeout",
        "page-error",
        "server-error",
        "client-error",
        "request-failure",
        "console-error",
      ]);
      expect(Object.isFrozen(SIGNAL_CATEGORIES)).toBe(true);
    });

    it("MAX_SIGNALS_PER_OBSERVATION is 20", () => {
      expect(MAX_SIGNALS_PER_OBSERVATION).toBe(20);
    });

    it("DEDUP_KEY_VERSION is dedup/v1", () => {
      expect(DEDUP_KEY_VERSION).toBe("dedup/v1");
    });
  });

  describe("extractSignals", () => {
    // AC-1: evidence becomes signals
    it("AC-1: evidence becomes signals in design order, with the echo and the warning absent", () => {
      const result = extractSignals({
        outcome: "page-crashed",
        startUrl: START,
        evidence: evidence({
          pageErrors: ["Cannot read 'total' of undefined"],
          failedRequests: [
            { url: "https://shop.example.com/api/a", status: 503 },
            { url: "https://shop.example.com/api/b", status: 404 },
            { url: "https://cdn.example.net/c.js", status: 0 },
          ],
          console: [
            { level: "error", text: "Failed to load resource: the server responded with a status of 503" },
            { level: "warning", text: "deprecated api" },
            { level: "error", text: "Uncaught TypeError: boom" },
          ],
        }),
      });

      expect(result.signals).toEqual([
        { category: "page-crash", message: "page-crashed", url: START },
        { category: "page-error", message: "Cannot read 'total' of undefined", url: START },
        { category: "server-error", message: "status 503", url: "https://shop.example.com/api/a" },
        { category: "client-error", message: "status 404", url: "https://shop.example.com/api/b" },
        { category: "request-failure", message: "request failed", url: "https://cdn.example.net/c.js" },
        { category: "console-error", message: "Uncaught TypeError: boom", url: START },
      ]);
      expect(result.signals).toHaveLength(6);
      expect(result.dropped).toBe(0);
    });

    // AC-2: the cap holds
    it("AC-2: 30 page errors give 20 signals and dropped 10", () => {
      const result = extract({ pageErrors: numbered("error", 30) });

      expect(result.signals).toHaveLength(20);
      expect(result.dropped).toBe(10);
    });

    it("outcome signals map page-crashed, navigation-failed and timeout to their categories and messages", () => {
      expect(extract({}, "page-crashed").signals).toEqual([
        { category: "page-crash", message: "page-crashed", url: START },
      ]);
      expect(extract({}, "navigation-failed").signals).toEqual([
        { category: "navigation-failure", message: "navigation-failed", url: START },
      ]);
      expect(extract({}, "timeout").signals).toEqual([{ category: "timeout", message: "timeout", url: START }]);
    });

    it("outcome completed and unsupported-browser give no outcome signal", () => {
      expect(extract({}, "completed").signals).toEqual([]);
      expect(extract({}, "unsupported-browser").signals).toEqual([]);
    });

    it("page error keeps the raw error message and the start url", () => {
      expect(extract({ pageErrors: ["Boom 42 at https://shop.example.com/x?y=1"] }).signals).toEqual([
        { category: "page-error", message: "Boom 42 at https://shop.example.com/x?y=1", url: START },
      ]);
    });

    it("failed request with status 400 to 499 is client-error and 500 to 599 is server-error, with the request url", () => {
      expect(
        extract({
          failedRequests: [
            { url: "https://shop.example.com/a/400", status: 400 },
            { url: "https://shop.example.com/a/499", status: 499 },
            { url: "https://shop.example.com/a/500", status: 500 },
            { url: "https://shop.example.com/a/599", status: 599 },
          ],
        }).signals,
      ).toEqual([
        { category: "client-error", message: "status 400", url: "https://shop.example.com/a/400" },
        { category: "client-error", message: "status 499", url: "https://shop.example.com/a/499" },
        { category: "server-error", message: "status 500", url: "https://shop.example.com/a/500" },
        { category: "server-error", message: "status 599", url: "https://shop.example.com/a/599" },
      ]);
    });

    it("failed request with status 0 is request-failure with message request failed", () => {
      expect(extract({ failedRequests: [{ url: "https://cdn.example.net/c.js", status: 0 }] }).signals).toEqual([
        { category: "request-failure", message: "request failed", url: "https://cdn.example.net/c.js" },
      ]);
    });

    it("statuses 399 and 600 are not signals", () => {
      const result = extract({
        failedRequests: [
          { url: "https://shop.example.com/a/399", status: 399 },
          { url: "https://shop.example.com/a/600", status: 600 },
        ],
      });

      expect(result.signals).toEqual([]);
      expect(result.dropped).toBe(0);
    });

    it("console error keeps the console text and the start url", () => {
      expect(extract({ console: [{ level: "error", text: "Uncaught TypeError: boom" }] }).signals).toEqual([
        { category: "console-error", message: "Uncaught TypeError: boom", url: START },
      ]);
    });

    it("console message starting with Failed to load resource: is skipped", () => {
      expect(
        extract({
          console: [{ level: "error", text: "Failed to load resource: net::ERR_FAILED" }],
        }).signals,
      ).toEqual([]);
    });

    it("console message that only contains Failed to load resource: after other text is kept", () => {
      expect(
        extract({
          console: [{ level: "error", text: "x Failed to load resource: net::ERR_FAILED" }],
        }).signals,
      ).toEqual([
        { category: "console-error", message: "x Failed to load resource: net::ERR_FAILED", url: START },
      ]);
    });

    it("console warning and log messages are skipped", () => {
      expect(
        extract({
          console: [
            { level: "warning", text: "deprecated api" },
            { level: "log", text: "hello" },
          ],
        }).signals,
      ).toEqual([]);
    });

    it("blocked requests produce no signal", () => {
      expect(extract({ blockedRequests: [{ url: "https://ads.example.net/x" }] }).signals).toEqual([]);
    });

    it("keeps the order: outcome, page errors, failed requests, then console errors", () => {
      const result = extract(
        {
          pageErrors: ["first error", "second error"],
          failedRequests: [
            { url: "https://shop.example.com/a", status: 503 },
            { url: "https://shop.example.com/b", status: 404 },
          ],
          console: [
            { level: "error", text: "console one" },
            { level: "error", text: "console two" },
          ],
        },
        "timeout",
      );

      expect(result.signals.map((signal) => signal.message)).toEqual([
        "timeout",
        "first error",
        "second error",
        "status 503",
        "status 404",
        "console one",
        "console two",
      ]);
    });

    it("a custom limit keeps the first signals in order and counts the rest as dropped", () => {
      const result = extract({ pageErrors: numbered("error", 8) }, "completed", 5);

      expect(result.signals.map((signal) => signal.message)).toEqual([
        "error 0",
        "error 1",
        "error 2",
        "error 3",
        "error 4",
      ]);
      expect(result.dropped).toBe(3);
    });

    it("the outcome signal counts toward the default cap", () => {
      const result = extract({ pageErrors: numbered("error", 30) }, "page-crashed");

      expect(result.signals).toHaveLength(20);
      expect(result.signals[0]).toEqual({ category: "page-crash", message: "page-crashed", url: START });
      expect(result.dropped).toBe(11);
    });

    it("returns a frozen result and a frozen signals array", () => {
      const result = extract({ pageErrors: ["boom"] }, "timeout");

      expect(Object.isFrozen(result)).toBe(true);
      expect(Object.isFrozen(result.signals)).toBe(true);
    });

    it("does not mutate its input", () => {
      const input = {
        outcome: "page-crashed" as const,
        startUrl: START,
        evidence: evidence({
          pageErrors: ["boom at https://shop.example.com/a?x=1"],
          failedRequests: [{ url: "https://shop.example.com/api", status: 503 }],
          console: [{ level: "error", text: "Uncaught boom" }],
        }),
      };
      const before = structuredClone(input);

      extractSignals(input);

      expect(input).toEqual(before);
    });
  });

  describe("normaliseRoute", () => {
    it("replaces a digit segment with :n", () => {
      expect(normaliseRoute("https://shop.example.com/orders/8812")).toBe("/orders/:n");
    });

    it("leaves a segment that is not all digits unchanged", () => {
      expect(normaliseRoute("https://shop.example.com/v2/items")).toBe("/v2/items");
    });

    it("replaces every digit segment in the path", () => {
      expect(normaliseRoute("https://shop.example.com/orders/8812/items/3")).toBe("/orders/:n/items/:n");
    });

    it("replaces a UUID segment with :uuid", () => {
      expect(normaliseRoute("https://shop.example.com/users/550e8400-e29b-41d4-a716-446655440000/profile")).toBe(
        "/users/:uuid/profile",
      );
    });

    it("replaces a 16 character hex segment with :hex", () => {
      expect(normaliseRoute("https://shop.example.com/blobs/0123456789abcdef")).toBe("/blobs/:hex");
    });

    it("leaves a 15 character hex segment unchanged", () => {
      expect(normaliseRoute("https://shop.example.com/blobs/0123456789abcde")).toBe("/blobs/0123456789abcde");
    });

    it("leaves a hex segment with a leading non-hex character unchanged", () => {
      expect(normaliseRoute("https://shop.example.com/blobs/g0123456789abcdef")).toBe("/blobs/g0123456789abcdef");
    });

    it("leaves a hex segment with a trailing non-hex character unchanged", () => {
      expect(normaliseRoute("https://shop.example.com/blobs/0123456789abcdefg")).toBe("/blobs/0123456789abcdefg");
    });

    it("leaves a UUID segment with trailing text unchanged", () => {
      expect(normaliseRoute("https://shop.example.com/users/550e8400-e29b-41d4-a716-446655440000x")).toBe(
        "/users/550e8400-e29b-41d4-a716-446655440000x",
      );
    });

    it("leaves a UUID segment with leading text unchanged", () => {
      expect(normaliseRoute("https://shop.example.com/users/x550e8400-e29b-41d4-a716-446655440000")).toBe(
        "/users/x550e8400-e29b-41d4-a716-446655440000",
      );
    });

    it("lower-cases the path", () => {
      expect(normaliseRoute("https://SHOP.example.com/Orders/Open")).toBe("/orders/open");
    });

    it("removes a trailing slash", () => {
      expect(normaliseRoute("https://shop.example.com/orders/8812/")).toBe("/orders/:n");
    });

    it("keeps the root path /", () => {
      expect(normaliseRoute("https://shop.example.com/")).toBe("/");
    });

    it("gives / for a url with no path", () => {
      expect(normaliseRoute("https://shop.example.com")).toBe("/");
    });

    it("drops the query and the fragment", () => {
      expect(normaliseRoute("https://shop.example.com/a?x=1#top")).toBe("/a");
    });

    it("gives :invalid for an unparseable url", () => {
      expect(normaliseRoute("not a url")).toBe(":invalid");
    });
  });

  describe("normaliseMessage", () => {
    it("replaces a URL with <url>, then lower-cases", () => {
      expect(normaliseMessage("Failed at https://shop.example.com/a?x=1 now")).toBe("failed at <url> now");
    });

    it("replaces an http url with <url> as well as an https url", () => {
      expect(normaliseMessage("GET http://shop.example.com/a failed")).toBe("get <url> failed");
    });

    it("replaces a UUID with <uuid>", () => {
      expect(normaliseMessage("Session 550E8400-E29B-41D4-A716-446655440000 expired")).toBe(
        "session <uuid> expired",
      );
    });

    it("replaces a run of 8 or more hex characters with a digit with <hex>", () => {
      expect(normaliseMessage("build cafe1234 ok")).toBe("build <hex> ok");
    });

    it("leaves a run of 8 or more hex letters with no digit unchanged", () => {
      expect(normaliseMessage("flag deadbeef set")).toBe("flag deadbeef set");
    });

    it("replaces a hex run of 8 digits with <hex>, since hex is applied before digit runs", () => {
      expect(normaliseMessage("order 12345678 failed")).toBe("order <hex> failed");
    });

    it("leaves a 7 character hex run with a digit to digit replacement", () => {
      expect(normaliseMessage("build abc1234 ok")).toBe("build abc<n> ok");
    });

    it("replaces double-quoted and single-quoted strings with <str>", () => {
      expect(normaliseMessage(`Cannot read 'total' and "items"`)).toBe("cannot read <str> and <str>");
    });

    it("replaces digit runs with <n>", () => {
      expect(normaliseMessage("retry 3 of 10")).toBe("retry <n> of <n>");
    });

    it("collapses whitespace and trims", () => {
      expect(normaliseMessage("  Order   failed\t\nhard  ")).toBe("order failed hard");
    });

    it("cuts the result at 200 characters", () => {
      expect(normaliseMessage("x".repeat(250))).toBe("x".repeat(200));
    });

    it("keeps a 200 character result unchanged", () => {
      expect(normaliseMessage("x".repeat(200))).toBe("x".repeat(200));
    });
  });

  describe("normaliseSignal", () => {
    it("normalises the route and the message of a page-error signal", () => {
      expect(
        normaliseSignal({
          category: "page-error",
          message: "Cannot read 'total' of order 8812",
          url: "https://shop.example.com/orders/8812/",
        }),
      ).toEqual({ category: "page-error", route: "/orders/:n", message: "cannot read <str> of order <n>" });
    });

    it("normalises the message of a console-error signal", () => {
      expect(
        normaliseSignal({
          category: "console-error",
          message: "Uncaught TypeError: boom 42",
          url: "https://shop.example.com/x",
        }),
      ).toEqual({ category: "console-error", route: "/x", message: "uncaught typeerror: boom <n>" });
    });

    it("leaves a server-error request message untouched", () => {
      expect(
        normaliseSignal({
          category: "server-error",
          message: "status 503",
          url: "https://shop.example.com/api/orders/8812",
        }),
      ).toEqual({ category: "server-error", route: "/api/orders/:n", message: "status 503" });
    });

    it("leaves a client-error request message untouched", () => {
      expect(
        normaliseSignal({
          category: "client-error",
          message: "status 404",
          url: "https://shop.example.com/a",
        }),
      ).toEqual({ category: "client-error", route: "/a", message: "status 404" });
    });

    it("leaves a request-failure message untouched", () => {
      expect(
        normaliseSignal({
          category: "request-failure",
          message: "request failed",
          url: "https://cdn.example.net/c.js",
        }),
      ).toEqual({ category: "request-failure", route: "/c.js", message: "request failed" });
    });

    it("leaves an outcome message untouched", () => {
      expect(
        normaliseSignal({
          category: "page-crash",
          message: "page-crashed",
          url: "https://shop.example.com/checkout",
        }),
      ).toEqual({ category: "page-crash", route: "/checkout", message: "page-crashed" });
    });
  });

  describe("dedupBasis", () => {
    it("joins version, entry id, category, route and message with | separators", () => {
      expect(
        dedupBasis("entry-1", { category: "page-error", route: "/orders/:n", message: "cannot read <str>" }),
      ).toBe("dedup/v1|entry-1|page-error|/orders/:n|cannot read <str>");
    });
  });

  // AC-3: two runs of one defect share a key basis
  describe("AC-3 two runs of one defect", () => {
    it("AC-3: two page errors on different order routes give route /orders/:n and one key basis", () => {
      const first = extractSignals({
        outcome: "completed",
        startUrl: "https://shop.example.com/orders/8812/",
        evidence: evidence({
          pageErrors: ["Cannot read 'total' of order 8812 at https://shop/a?x=1"],
        }),
      });
      const second = extractSignals({
        outcome: "completed",
        startUrl: "https://shop.example.com/orders/9917?tab=2",
        evidence: evidence({
          pageErrors: ["Cannot read 'items' of order 9917 at https://shop/b"],
        }),
      });

      const a = normaliseSignal(first.signals[0]!);
      const b = normaliseSignal(second.signals[0]!);

      expect(a.route).toBe("/orders/:n");
      expect(b.route).toBe("/orders/:n");
      expect(dedupBasis("entry-1", a)).toBe(dedupBasis("entry-1", b));
      expect(dedupBasis("entry-1", a)).toBe(
        "dedup/v1|entry-1|page-error|/orders/:n|cannot read <str> of order <n> at <url>",
      );
    });
  });
});
