import type { JourneyRequest, JourneyRunner, RawJourney } from "@ravintio/application";
import { VIEWPORT_SIZES } from "@ravintio/domain";
import { FIXED_TIME } from "./fake-dependencies.ts";

function defaultJourney(request: JourneyRequest): RawJourney {
  return {
    outcome: "completed",
    startUrl: request.startUrl,
    startedAt: FIXED_TIME,
    finishedAt: FIXED_TIME,
    console: [],
    pageErrors: [],
    failedRequests: [],
    blockedRequests: [{ method: "GET", url: "https://cdn.other.example/x.js?token=abc" }],
    screenshot: Uint8Array.of(137, 80, 78, 71),
    environment: {
      browserName: "chromium",
      browserVersion: "0.0.0",
      viewport: VIEWPORT_SIZES[request.viewport],
      locale: "en-GB",
    },
  };
}

export class FakeJourneyRunner implements JourneyRunner {
  readonly requests: JourneyRequest[] = [];
  private readonly script: (request: JourneyRequest) => RawJourney;

  constructor(script: (request: JourneyRequest) => RawJourney = defaultJourney) {
    this.script = script;
  }

  async run(request: JourneyRequest): Promise<RawJourney> {
    this.requests.push(request);
    return this.script(request);
  }
}
