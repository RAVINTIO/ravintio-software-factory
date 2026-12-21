import { chromium, errors } from "playwright";
import type { BrowserContext, Page, Route, WebSocketRoute } from "playwright";
import type { CoverageEntry } from "@ravintio/domain";
import type { JourneyRequest, JourneyRunner, RawJourney } from "@ravintio/application";
import { VIEWPORT_SIZES, isHostAllowed } from "@ravintio/domain";
import type { JourneyOutcome, RawBlockedRequest, RawConsoleMessage, RawFailedRequest } from "@ravintio/domain";

export type RouteFulfil = (
  url: string,
) => { readonly status: number; readonly contentType: string; readonly body: string } | undefined;

export type PlaywrightJourneyRunnerOptions = {
  readonly executablePath?: string | undefined;
  readonly launchArgs?: readonly string[] | undefined;
  readonly fulfil?: RouteFulfil | undefined;
  readonly locale?: string | undefined;
};

const DEFAULT_LOCALE = "en-GB";
const HTTP_ERROR_STATUS = 400;
const BLOCKED_SOCKET_CLOSE_CODE = 1008;

// Evidence gathered while one journey runs. The listeners and route handlers write into it.
type Evidence = {
  readonly consoleMessages: RawConsoleMessage[];
  readonly pageErrors: string[];
  readonly failedRequests: RawFailedRequest[];
  readonly blockedRequests: RawBlockedRequest[];
  readonly blockedUrls: Set<string>;
  crashed: boolean;
};

export class PlaywrightJourneyRunner implements JourneyRunner {
  private readonly options: PlaywrightJourneyRunnerOptions;

  constructor(options: PlaywrightJourneyRunnerOptions = {}) {
    this.options = options;
  }

  async run(request: JourneyRequest): Promise<RawJourney> {
    const locale = this.options.locale ?? DEFAULT_LOCALE;
    const viewport = VIEWPORT_SIZES[request.viewport];
    const evidence = emptyEvidence();
    const startedAt = new Date().toISOString();
    let outcome: JourneyOutcome = "completed";
    let screenshot: Uint8Array | null = null;
    let browserVersion = "";

    const browser = await chromium.launch(launchOptions(this.options));
    try {
      browserVersion = browser.version();
      const context = await browser.newContext({
        viewport,
        locale,
        serviceWorkers: "block",
        acceptDownloads: false,
      });
      try {
        await guardRequests(context, request.entry, evidence, this.options.fulfil);
        const page = await context.newPage();
        observePage(page, evidence);
        outcome = await navigate(page, request, evidence);
        if (outcome === "completed") screenshot = await captureScreenshot(page, request.timeoutMs);
      } finally {
        await context.close();
      }
    } finally {
      await browser.close();
    }

    return {
      outcome,
      startUrl: request.startUrl,
      startedAt,
      finishedAt: new Date().toISOString(),
      console: evidence.consoleMessages,
      pageErrors: evidence.pageErrors,
      failedRequests: evidence.failedRequests,
      blockedRequests: evidence.blockedRequests,
      screenshot,
      environment: { browserName: "chromium", browserVersion, viewport, locale },
    };
  }
}

function emptyEvidence(): Evidence {
  return {
    consoleMessages: [],
    pageErrors: [],
    failedRequests: [],
    blockedRequests: [],
    blockedUrls: new Set<string>(),
    crashed: false,
  };
}

function launchOptions(options: PlaywrightJourneyRunnerOptions) {
  return {
    headless: true,
    ...(options.executablePath !== undefined ? { executablePath: options.executablePath } : {}),
    ...(options.launchArgs !== undefined ? { args: [...options.launchArgs] } : {}),
  };
}

// Every HTTP request and every WebSocket passes the host rule before anything else happens to it.
async function guardRequests(
  context: BrowserContext,
  entry: CoverageEntry,
  evidence: Evidence,
  fulfil: PlaywrightJourneyRunnerOptions["fulfil"],
): Promise<void> {
  await context.route("**/*", (route) => handleRoute(route, entry, evidence, fulfil));
  // context.route does not see WebSockets. Check each one against the same host rule.
  await context.routeWebSocket(
    () => true,
    (socket) => handleSocket(socket, entry, evidence),
  );
}

async function handleRoute(
  route: Route,
  entry: CoverageEntry,
  evidence: Evidence,
  fulfil: PlaywrightJourneyRunnerOptions["fulfil"],
): Promise<void> {
  const req = route.request();
  const url = req.url();
  if (!isHostAllowed(entry, url)) {
    evidence.blockedRequests.push({ method: req.method(), url });
    evidence.blockedUrls.add(url);
    await route.abort("blockedbyclient");
    return;
  }
  const response = fulfil?.(url);
  if (response !== undefined) {
    await route.fulfill(response);
  } else {
    await route.continue();
  }
}

function handleSocket(socket: WebSocketRoute, entry: CoverageEntry, evidence: Evidence): void {
  const url = socket.url();
  if (!isHostAllowed(entry, toHttpsForm(url))) {
    evidence.blockedRequests.push({ method: "GET", url });
    void socket.close({ code: BLOCKED_SOCKET_CLOSE_CODE, reason: "blocked host" });
    return;
  }
  socket.connectToServer();
}

function observePage(page: Page, evidence: Evidence): void {
  page.on("console", (msg) => evidence.consoleMessages.push({ level: msg.type(), text: msg.text() }));
  page.on("pageerror", (error) => evidence.pageErrors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= HTTP_ERROR_STATUS) {
      evidence.failedRequests.push({
        method: response.request().method(),
        url: response.url(),
        status: response.status(),
      });
    }
  });
  page.on("requestfailed", (req) => {
    if (!evidence.blockedUrls.has(req.url())) {
      evidence.failedRequests.push({ method: req.method(), url: req.url(), status: 0 });
    }
  });
  page.on("crash", () => {
    evidence.crashed = true;
  });
}

async function navigate(page: Page, request: JourneyRequest, evidence: Evidence): Promise<JourneyOutcome> {
  try {
    await page.goto(request.startUrl, { waitUntil: "load", timeout: request.timeoutMs });
  } catch (error) {
    return evidence.crashed ? "page-crashed" : outcomeForNavigationError(error);
  }
  return evidence.crashed ? "page-crashed" : "completed";
}

function outcomeForNavigationError(error: unknown): JourneyOutcome {
  return error instanceof errors.TimeoutError ? "timeout" : "navigation-failed";
}

// A page that cannot render a screenshot still yields its other evidence.
async function captureScreenshot(page: Page, timeoutMs: number): Promise<Uint8Array | null> {
  try {
    const png = await page.screenshot({ fullPage: true, type: "png", timeout: timeoutMs });
    return new Uint8Array(png);
  } catch {
    return null;
  }
}

// The host rule accepts only https URLs, so a wss URL takes the https form for the check.
function toHttpsForm(url: string): string {
  return url.startsWith("wss://") ? `https://${url.slice("wss://".length)}` : url;
}
