---
title: "Story Map - 0000008-operations-and-observability"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000008-operations-and-observability

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Decide a control | Map a state and a command to the next state or a refusal | US-025 | REQ-026 |
| Decide a control | Say whether a state may start a step | US-025 | REQ-026 |
| Control a worker | Apply a human command and store one audit event | US-026 | REQ-027 |
| Control a worker | Deny any other role and raise a security event | US-026 | REQ-027 |
| Run a step | Refuse a worker that is not running | US-026 | REQ-027 |
| Run a step | Store a started checkpoint, run the use case, and store the outcome | US-026 | REQ-027 |
| Recover | Replay a stored checkpoint for a human, linked to the original | US-026 | REQ-027 |
| Store state | Keep control state, events, and checkpoints in PostgreSQL | US-026 | REQ-027 |
| Watch | Emit spans and metrics for steps, transitions, model calls, browser sessions, and controls | US-027 | REQ-028 |
| Watch | Drop any attribute outside the allowlist | US-027 | REQ-028 |
| Export | Send spans and metrics through the OpenTelemetry API | US-028 | REQ-029 |
| Alert | Raise alerts and draw dashboards | none | gap: out of scope |
| Operate | Follow a runbook for each control | none | gap: out of scope |

## Gaps

- Alerts and dashboards: brief 3 keeps the system out of the observability platform's job. Row 9 runbooks name the alert rules.
- Runbooks: row 9 writes them.
