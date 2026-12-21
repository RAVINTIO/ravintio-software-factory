// REGRESSION-CANDIDATE: covers the Playwright runner capturing evidence, blocking foreign hosts, and mapping navigation failures and timeouts, tagged for human review
import { describe, expect, it } from "vitest";
import { PlaywrightJourneyRunner } from "../src/index.ts";
import type { JourneyRequest } from "@ravintio/application";
import type { CoverageEntry } from "@ravintio/domain";

const HOST = "shop.staging.example.com";
const FIXTURE_URL = `https://${HOST}/fixture`;
const EVIL_URL = "https://cdn.other.example/evil.js";

const entry: CoverageEntry = {
  id: "fixture-entry",
  environment: "staging",
  allowedHosts: [HOST],
  auth: { method: "none" },
  startRoute: "/fixture",
  setup: [],
  cleanup: [],
  viewports: ["tablet"],
  browsers: ["chromium"],
  checks: ["console"],
  risk: "low",
  traffic: "low",
  businessPriority: "low",
  owner: "test-team",
  reviewBy: "2027-06-30",
};

const FIXTURE_HTML = `<!doctype html><html><body><h1>Fixture</h1>
<script>console.error("fixture console error");</script>
<script>throw new Error("fixture thrown error");</script>
<img src="https://${HOST}/missing.png">
<script src="${EVIL_URL}"></script>
</body></html>`;

const fulfil = (url: string) => {
  if (url === FIXTURE_URL) return { status: 200, contentType: "text/html", body: FIXTURE_HTML };
  if (url === `https://${HOST}/missing.png`) return { status: 404, contentType: "text/plain", body: "missing" };
  if (url === EVIL_URL) return { status: 200, contentType: "text/javascript", body: 'console.log("evil ran");' };
  return undefined;
};

const runner = (): PlaywrightJourneyRunner =>
  new PlaywrightJourneyRunner({
    executablePath: process.env["CHROMIUM_EXECUTABLE_PATH"] || undefined,
    launchArgs: ["--host-resolver-rules=MAP * ~NOTFOUND"],
    fulfil,
  });

const request = (overrides: Partial<JourneyRequest> = {}): JourneyRequest => ({
  entry,
  viewport: "tablet",
  browser: "chromium",
  startUrl: FIXTURE_URL,
  timeoutMs: 20_000,
  ...overrides,
});

describe("req-013 playwright-journey-runner: AC-1 a journey captures evidence", () => {
  it("req-013 captures the console error, the failed image, the thrown error and a PNG screenshot", async () => {
    const journey = await runner().run(request());

    expect(journey.outcome).toBe("completed");
    expect(journey.startUrl).toBe(FIXTURE_URL);
    expect(journey.console).toContainEqual({ level: "error", text: "fixture console error" });
    expect(journey.failedRequests).toContainEqual({
      method: "GET",
      url: `https://${HOST}/missing.png`,
      status: 404,
    });
    expect(journey.pageErrors.some((e) => e.includes("fixture thrown error"))).toBe(true);
    expect(Array.from(journey.screenshot?.slice(0, 4) ?? [])).toEqual([137, 80, 78, 71]);
    expect(journey.environment).toMatchObject({
      browserName: "chromium",
      viewport: { width: 820, height: 1180 },
      locale: "en-GB",
    });
    expect(journey.environment.browserVersion).not.toBe("");
    expect(Date.parse(journey.startedAt)).toBeLessThanOrEqual(Date.parse(journey.finishedAt));
  });
});

describe("req-013 playwright-journey-runner: AC-2 foreign hosts never load", () => {
  it("req-013 lists the foreign script as blocked and never runs it", async () => {
    const journey = await runner().run(request());

    expect(journey.blockedRequests).toContainEqual({ method: "GET", url: EVIL_URL });
    expect(journey.console.some((c) => c.text.includes("evil ran"))).toBe(false);
    expect(journey.failedRequests.some((f) => f.url === EVIL_URL)).toBe(false);
  });
});

describe("req-013 playwright-journey-runner: improvement: foreign WebSockets", () => {
  it("req-013 lists a WebSocket to a foreign host as blocked", async () => {
    const socketUrl = "wss://cdn.other.example/socket";
    const html = `<!doctype html><html><body><script>
      const ws = new WebSocket("${socketUrl}");
      ws.onopen = () => console.log("socket opened");
    </script></body></html>`;
    const journey = await new PlaywrightJourneyRunner({
      executablePath: process.env["CHROMIUM_EXECUTABLE_PATH"] || undefined,
      launchArgs: ["--host-resolver-rules=MAP * ~NOTFOUND"],
      fulfil: (url) => (url === FIXTURE_URL ? { status: 200, contentType: "text/html", body: html } : undefined),
    }).run(request());

    expect(journey.outcome).toBe("completed");
    expect(journey.blockedRequests).toContainEqual({ method: "GET", url: socketUrl });
    expect(journey.console.some((c) => c.text.includes("socket opened"))).toBe(false);
  });
});

describe("req-013 playwright-journey-runner: failed runs", () => {
  it("req-013 an unreachable start URL ends with navigation-failed and no screenshot", async () => {
    const journey = await runner().run(request({ startUrl: `https://${HOST}/unserved` }));

    expect(journey.outcome).toBe("navigation-failed");
    expect(journey.screenshot).toBeNull();
  });

  it("req-013 a run past its timeout ends with timeout and no screenshot", async () => {
    const journey = await runner().run(request({ timeoutMs: 1 }));

    expect(journey.outcome).toBe("timeout");
    expect(journey.screenshot).toBeNull();
  });
});
