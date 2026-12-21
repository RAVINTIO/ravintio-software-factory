import { chromium, errors } from "playwright";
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

export class PlaywrightJourneyRunner implements JourneyRunner {
  private readonly options: PlaywrightJourneyRunnerOptions;

  constructor(options: PlaywrightJourneyRunnerOptions = {}) {
    this.options = options;
  }

  async run(request: JourneyRequest): Promise<RawJourney> {
    const { executablePath, launchArgs, fulfil } = this.options;
    const locale = this.options.locale ?? "en-GB";
    const viewport = VIEWPORT_SIZES[request.viewport];
    const consoleMessages: RawConsoleMessage[] = [];
    const pageErrors: string[] = [];
    const failedRequests: RawFailedRequest[] = [];
    const blockedRequests: RawBlockedRequest[] = [];
    const blockedUrls = new Set<string>();
    let crashed = false;
    let outcome: JourneyOutcome = "completed";
    let screenshot: Uint8Array | null = null;
    let browserVersion = "";
    const startedAt = new Date().toISOString();

    const browser = await chromium.launch({
      headless: true,
      ...(executablePath !== undefined ? { executablePath } : {}),
      ...(launchArgs !== undefined ? { args: [...launchArgs] } : {}),
    });
    try {
      browserVersion = browser.version();
      const context = await browser.newContext({
        viewport,
        locale,
        serviceWorkers: "block",
        acceptDownloads: false,
      });
      try {
        await context.route("**/*", async (route) => {
          const req = route.request();
          const url = req.url();
          if (!isHostAllowed(request.entry, url)) {
            blockedRequests.push({ method: req.method(), url });
            blockedUrls.add(url);
            await route.abort("blockedbyclient");
            return;
          }
          const response = fulfil?.(url);
          if (response !== undefined) {
            await route.fulfill(response);
          } else {
            await route.continue();
          }
        });
        // context.route does not see WebSockets. Check each one against the same host rule.
        await context.routeWebSocket(
          () => true,
          (socket) => {
            const url = socket.url();
            if (!isHostAllowed(request.entry, toHttpsForm(url))) {
              blockedRequests.push({ method: "GET", url });
              void socket.close({ code: 1008, reason: "blocked host" });
              return;
            }
            socket.connectToServer();
          },
        );
        const page = await context.newPage();
        page.on("console", (msg) => consoleMessages.push({ level: msg.type(), text: msg.text() }));
        page.on("pageerror", (error) => pageErrors.push(error.message));
        page.on("response", (response) => {
          if (response.status() >= 400) {
            failedRequests.push({
              method: response.request().method(),
              url: response.url(),
              status: response.status(),
            });
          }
        });
        page.on("requestfailed", (req) => {
          if (!blockedUrls.has(req.url())) failedRequests.push({ method: req.method(), url: req.url(), status: 0 });
        });
        page.on("crash", () => {
          crashed = true;
        });

        try {
          await page.goto(request.startUrl, { waitUntil: "load", timeout: request.timeoutMs });
        } catch (error) {
          if (crashed) outcome = "page-crashed";
          else if (error instanceof errors.TimeoutError) outcome = "timeout";
          else outcome = "navigation-failed";
        }
        if (crashed) outcome = "page-crashed";
        if (outcome === "completed") {
          try {
            const png = await page.screenshot({ fullPage: true, type: "png", timeout: request.timeoutMs });
            screenshot = new Uint8Array(png);
          } catch {
            // A page that cannot render a screenshot still yields its other evidence.
            screenshot = null;
          }
        }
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
      console: consoleMessages,
      pageErrors,
      failedRequests,
      blockedRequests,
      screenshot,
      environment: { browserName: "chromium", browserVersion, viewport, locale },
    };
  }
}

// The host rule accepts only https URLs, so a wss URL takes the https form for the check.
function toHttpsForm(url: string): string {
  return url.startsWith("wss://") ? `https://${url.slice("wss://".length)}` : url;
}
