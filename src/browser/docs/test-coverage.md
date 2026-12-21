# Browser - test coverage

`test/test-req-013-playwright-journey-runner.test.ts` drives real Chromium against fixture pages. It covers captured evidence, a blocked script, a blocked WebSocket, a failed navigation, and a timeout.

Each test maps every host to NOTFOUND, so no request reaches the network. This component has no mutation run, as with adapters (ADR-0007).
