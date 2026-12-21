---
title: "ADR 0012: A browser component runs Chromium through Playwright"
summary: "A new browser component implements the JourneyRunner port with Playwright 1.66.1 and Chromium only."
status: "accepted"
component: "browser"
version: "0.4.0"
---
# ADR-0012 - A browser component runs Chromium through Playwright

**Feature:** 0000004-browser-evidence-capture
**Component:** browser
**Decided by:** agent
**Date:** 2026-12-21T09:58:45Z

## Context

Brief section 7 names Playwright for Chromium control. Section 8 names a `packages/browser` package. Section 10 asks that browser access reach configured hosts only.

## Decision

- A new `browser` component holds `PlaywrightJourneyRunner`, which implements the application `JourneyRunner` port.
- It pins `playwright` 1.66.1 and runs Chromium only. For any other browser, discovery records `unsupported-browser` and skips the run.
- Each run launches a browser and a fresh context, so no cookie or storage survives a run.
- A context route checks every HTTP request with `isHostAllowed` before it leaves the browser. A WebSocket route checks each socket the same way.
- The component has no mutation run, as with adapters (ADR-0007). Fixture-page tests check its behaviour.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Runner code inside application | One less component | Application gains browser I/O | ADR-0003 keeps I/O at the edges |
| `@playwright/test` as the runner | Built-in fixtures | A second test runner beside Vitest | The library API is enough |
| A proxy for the host check | Covers every process | Needs a network service | The context route stops requests inside the browser |

## Consequences

**Positive:**
- The host check runs in code on every request.

**Negative:**
- CI downloads Chromium on each run.
