---
title: "Risk Register - operations-and-observability"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.8.0"
---
# Risk Register - operations-and-observability

**Feature:** 0000008-operations-and-observability
**Version:** 0.8.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-022 | security | A telemetry attribute carries page text, model text, or a secret out of the trust boundary | medium | high | `telemetryAttributes` keeps allowlisted keys and short id strings only. A span records an error by class name only. A test reads every recorded attribute | open |
| R-023 | security | A non-human role pauses, revokes, or replays a worker | low | high | `controlWorker` and `replayCheckpoint` deny every role but `human` and raise a security event | open |
| R-024 | security | A checkpoint stores a repository credential from the fix command | medium | high | The gate refuses a remote URL with a user name or password before it stores anything | open |
| R-025 | operational | An operator expects a pause to stop a running step | high | low | The ADR and the interface contract state that a control takes effect at the next step | open |
| R-026 | operational | A replay repeats a side effect | low | medium | Each use case keeps its idempotency keys and lease. The fixer reuses an open pull request | open |
| R-027 | technical | Two operators send controls at once and one change is lost | low | medium | The store guards each write by the version it read, and a lost race gives `conflict` | open |
| R-028 | operational | Checkpoints grow with no limit | medium | low | Row 9 adds a retention rule | open |
| R-029 | technical | Assumption: the SDK in-memory exporters show what a real exporter receives | medium | medium | The adapter uses only the stable OpenTelemetry API, and the exporters read the same SDK data | open |
