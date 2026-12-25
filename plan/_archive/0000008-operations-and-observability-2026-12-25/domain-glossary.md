---
title: "Domain Glossary - operations-and-observability"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.8.0"
---
# Domain Glossary - operations-and-observability

**Feature:** 0000008-operations-and-observability
**Version:** 0.8.0

> Terms from the earlier glossaries in `plan/_archive/` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Worker | A named process that runs discovery, triage, or fix steps | none | application, adapters |
| Worker state | One of running, paused, draining, or revoked | control state | domain, application |
| Control command | One of pause, resume, drain, or revoke, sent by a human | command | domain, application |
| Drain | A state that refuses new steps and marks the worker for shutdown | draining | domain |
| Revoke | A terminal state that refuses every step and every command | revoked | domain |
| Worker step | One discovery, triage, or fix use case run with its command | step | application |
| Gate | `runWorkerStep`, the one entry that checks the state and stores a checkpoint | none | application |
| Checkpoint | A stored record of one step: the command, the status, and the outcome kind or error class | none | application, adapters |
| Replay | A rerun of a stored checkpoint's step, linked to the original | none | application |
| Telemetry | Spans and metrics that the system emits for an observability platform | signals | application, observability |
| Attribute allowlist | The keys and value shapes that a telemetry attribute may use | allowlist | application |
