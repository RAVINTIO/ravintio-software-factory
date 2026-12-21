# Browser - purpose

The browser component runs one coverage journey in Playwright Chromium. `runDiscovery` in application calls it through the `JourneyRunner` port.

- `PlaywrightJourneyRunner`: each run launches Chromium and opens a fresh context at the viewport size. It closes both at the end.
- A context route aborts each request that fails `isHostAllowed` and lists it under `blockedRequests`. A WebSocket route applies the same rule to each WebSocket.
- The run captures console messages, page errors, failed requests, and a full-page PNG screenshot.
- The runner never redacts or stores. `recordObservation` in application does both.
