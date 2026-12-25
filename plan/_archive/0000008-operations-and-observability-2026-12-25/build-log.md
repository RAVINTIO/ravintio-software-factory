---
title: "Build Log - 0000008-operations-and-observability"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000008-operations-and-observability

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000008-operations-and-observability` |
| Pipeline start | `2026-12-25T10:31:33Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-25T10:31:33Z` |
| End | `2026-12-25T10:36:42Z` |
| Wall clock | `5` |
| Wall clock (s) | `309` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: clean clone of 63a77f1 started, output at the scratchpad baseline-8.log (2026-12-25T10:32:00Z)
- Baseline: restarted after PostgreSQL came back up, same output path (2026-12-25T10:32:13Z)
- Adoption mode: standard-iterative (signal: plan/_archive/0000007-fixer-pull-request-2026-12-25 exists). Version 0.8.0 (2026-12-25T10:33:35Z)
- Backlog pickup: 0 entries (2026-12-25T10:33:35Z)
- P0 exchange (problem): Q: what does this row deliver? / A: worker controls with audited checkpoints, and OpenTelemetry traces and metrics (source: roadmap row 8, brief 13) (2026-12-25T10:33:35Z)
- P0 exchange (decomposition): Q: fit the 8-point budget? / A: control policy (S, 2), controls and checkpoints (M, 3), telemetry port (S, 2), OpenTelemetry adapter (S, 1) (2026-12-25T10:33:35Z)
- P0 exchange (authority): Q: who may control a worker? / A: the human role only. Any other role gets denied and raises a security event (2026-12-25T10:33:35Z)
- P0 exchange (checkpoint): Q: what is a checkpoint? / A: one stored record per worker step, with the step command, the status, and the outcome kind (2026-12-25T10:33:35Z)
- P0 exchange (replay): Q: how is replay safe? / A: it reruns a stored step through the same idempotent use case, linked to the original checkpoint (2026-12-25T10:33:35Z)
- P0 exchange (telemetry): Q: which signals? / A: spans and metrics through a port, with ids, kinds, and outcomes as attributes and never text (2026-12-25T10:33:35Z)
- P0 exchange (dashboards): Q: dashboards and alerts? / A: out of scope. The system emits OpenTelemetry for an existing platform (brief 3) (2026-12-25T10:33:35Z)
- P0 exchange (nfr): Q: measurable targets? / A: domain mutation 90, application mutation 80, and no text attribute on any span or metric (2026-12-25T10:33:35Z)
- Scope Lock (happy path): a running worker runs a step, records a checkpoint, and emits a span and metrics [source: agent] (2026-12-25T10:33:35Z)
- Scope Lock (first-run path): a worker with no stored control state counts as running [source: agent] (2026-12-25T10:33:35Z)
- Scope Lock (cross-session continuity): a paused worker stays paused across restarts, and a human replays a stored checkpoint [source: agent] (2026-12-25T10:33:35Z)
- Scope Lock (error path): a paused, draining, or revoked worker starts no step. A failed step records a failed checkpoint [source: agent] (2026-12-25T10:33:35Z)
- Scope Lock complete. All four scenario paths captured (2026-12-25T10:33:35Z)
- Baseline: clean clone of 63a77f1 ran the suite with PostgreSQL and Chromium. 1264 passed, 0 failed. Mutation still running (2026-12-25T10:35:02Z)
- Design confirmed: agent (2026-12-25T10:35:02Z)
- Run speed: standard (2026-12-25T10:35:02Z)
- Baseline: mutation done, domain 96.55, application 93.96. Baseline failures: none (2026-12-25T10:36:34Z)
- Complete: P0 (2026-12-25T10:36:42Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-25T10:36:42Z` |
| End | `2026-12-25T10:41:44Z` |
| Wall clock | `5` |
| Wall clock (s) | `302` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Deviation: design guards applyControl by the stored version, not the state, so a pause, resume, and pause race cannot pass. ADR-0024 records it (2026-12-25T10:39:28Z)
- Version: @opentelemetry/api 1.10.0 latest at registry.npmjs.org (2026-12-25T10:41:15Z)
- Version: @opentelemetry/sdk-trace-base 2.12.0 latest at registry.npmjs.org (2026-12-25T10:41:15Z)
- Version: @opentelemetry/sdk-metrics 3.2.0 latest at registry.npmjs.org (2026-12-25T10:41:15Z)
- Consistency check: clean (2026-12-25T10:41:15Z)
- Deviation: npm marks @opentelemetry/sdk-trace-base 2.12.0 deprecated, and its peer range excludes api 1.10.0. The run uses @opentelemetry/sdk-trace 3.2.0, the latest release (2026-12-25T10:41:38Z)
- Version: @opentelemetry/sdk-trace 3.2.0 latest at registry.npmjs.org (2026-12-25T10:41:43Z)
- Complete: P1 (2026-12-25T10:41:44Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-25T10:41:44Z` |
| End | `2026-12-25T10:58:30Z` |
| Wall clock | `16` |
| Wall clock (s) | `1006` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `13` |
| MCP calls | `0` |
| Parallel task batches | `3` |
| Notes | `none` |
- Batch 1: U1 (REQ-026) and U2 (REQ-028) test-writers in one parallel message. Model: haiku for U1, sonnet for U2, because U2 spans six use case files (2026-12-25T10:42:05Z)
- In progress: REQ-026 and REQ-028 test-writers (2026-12-25T10:42:05Z)
- RED: REQ-026 (2026-12-25T10:42:52Z)
- GREEN: REQ-026 (2026-12-25T10:43:24Z)
- Tests run: REQ-026: domain project, 990 passed (2026-12-25T10:43:24Z)
- Done: REQ-026 test-writer (code, haiku, low, 2026-12-25T10:43:24Z)
- Done: REQ-026 implementer (code, haiku, low, 2026-12-25T10:43:24Z)
- RED: REQ-028 (2026-12-25T10:43:28Z)
- Deviation: sdk-trace 3.2.0 names its provider TracerProvider, and sdk-metrics 3.2.0 has no manual reader. REQ-029 now names TracerProvider and a periodic reader with forceFlush (2026-12-25T10:44:10Z)
- Batch departure: the observability package and its locked dependencies land now, while U2 runs. U4 writes only src/observability and the lock file, so no unit shares a file (2026-12-25T10:44:10Z)
- In progress: REQ-027 and REQ-029 test-writers start while the REQ-028 implementer runs. Each writes only its own new test files (2026-12-25T10:44:20Z)
- GREEN: REQ-028 (2026-12-25T10:44:55Z)
- Tests run: REQ-028: application and test-support projects, 253 passed. Adapters project, 58 passed (2026-12-25T10:44:55Z)
- Done: REQ-028 test-writer (code, sonnet, low, 2026-12-25T10:44:55Z)
- Done: REQ-028 implementer (code, sonnet, low, 2026-12-25T10:44:55Z)
- RED: REQ-029 (2026-12-25T10:45:19Z)
- GREEN: REQ-029 (2026-12-25T10:45:52Z)
- Tests run: REQ-029: observability project, 6 passed (2026-12-25T10:45:52Z)
- Done: REQ-029 test-writer (code, sonnet, low, 2026-12-25T10:45:52Z)
- Done: REQ-029 implementer (code, sonnet, low, 2026-12-25T10:45:52Z)
- RED: REQ-027 (2026-12-25T10:46:08Z)
- Deviation: REQ-027 now names the worker id in a denied replay event. It is the checkpoint's worker id, or unknown when no checkpoint has the id (2026-12-25T10:46:08Z)
- GREEN: REQ-027 (2026-12-25T10:47:59Z)
- Tests run: REQ-027: application and test-support projects, 303 passed. Adapters project, 71 passed (2026-12-25T10:47:59Z)
- Done: REQ-027 test-writer (code, sonnet, low, 2026-12-25T10:47:59Z)
- Done: REQ-027 implementer (code, sonnet, low, 2026-12-25T10:47:59Z)
- In progress: REQ-027 and REQ-028 refactor with the improvement loop, and a domain mutation run for REQ-026 (2026-12-25T10:48:15Z)
- Improve: REQ-026: cycle 1: worker-control.ts mutation score 96.92, domain 97.11. The two survivors drop a typeof check that includes also covers, so no change worth making (2026-12-25T10:52:12Z)
- Done: REQ-026 refactor (code, primary, low, 2026-12-25T10:52:12Z)
- Done: REQ-029 refactor (code, primary, low, 2026-12-25T10:52:21Z)
- In progress: U5 living docs, in parallel with the application refactor. U5 writes docs only, so no file overlaps (2026-12-25T10:52:46Z)
- Improve: REQ-027: cycle 1: workers.ts mutation score rose from 81.88 to 98.68, application from 92.62 to 95.09, with added tests (2026-12-25T10:54:17Z)
- Improve: REQ-028: cycle 1: worker step and control signals gained tests. telemetry.ts mutation score stays at 100 (2026-12-25T10:54:17Z)
- Done: REQ-027 refactor (code, sonnet, low, 2026-12-25T10:54:17Z)
- Done: REQ-028 refactor (code, sonnet, low, 2026-12-25T10:54:17Z)
- RED: U5 (docs, 2026-12-25T10:54:17Z)
- GREEN: U5 (docs, 2026-12-25T10:54:28Z)
- Done: U5 (docs, sonnet, low, 2026-12-25T10:54:28Z)
- In progress: full suite run (2026-12-25T10:54:33Z)
- Tests run: full suite: 1424 passed, 0 failed, domain mutation 96.62, application mutation 95.09 (2026-12-25T10:58:30Z)
- Complete: P2 (2026-12-25T10:58:30Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-25T10:58:30Z` |
| End | `2026-12-25T11:02:49Z` |
| Wall clock | `4` |
| Wall clock (s) | `259` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Docs edit pass: 2 cycles, 5 fixes, prose-check exit 0. The agent also narrowed ADR-0024 to repository credentials, to match security finding S-006 (2026-12-25T11:02:19Z)
- Clean clone: 46 files, 1424 passed, 0 failed. Mutation: domain 96.68, application 95.09. Baseline check: no new failures (2026-12-25T11:02:49Z)
- Audit: pnpm audit, 0 vulnerabilities. Archetype gates: none installed (2026-12-25T11:02:49Z)
- Accepted: every criterion verified, no critical or high finding (2026-12-25T11:02:49Z)
- Complete: P3 (2026-12-25T11:02:49Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-25T11:02:49Z` |
| End | `2026-12-25T11:08:42Z` |
| Wall clock | `5` |
| Wall clock (s) | `353` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 5 (2026-12-25T11:03:09Z)
- Complete: P4 (2026-12-25T11:03:09Z)

- P4 closed: 2026-12-25T11:08:42Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `37` |
| Total wall clock (s) | `2229` |
| Total agents spawned | `14` |
| Total MCP calls | `0` |
| Phases using parallelism | `1` |
| Primary tier agent calls | `14` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `5` |
| Phases skipped | `none` |
- CI duration: 30s (run 51774866846, 2026-12-25T11:09:02Z)
- Merged: PR #8 (2026-12-25T11:08:42Z)
