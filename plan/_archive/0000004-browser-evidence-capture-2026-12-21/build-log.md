---
title: "Build Log - 0000004-browser-evidence-capture"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000004-browser-evidence-capture

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000004-browser-evidence-capture` |
| Pipeline start | `2026-12-21T09:54:15Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-21T09:54:15Z` |
| End | `2026-12-21T09:57:31Z` |
| Wall clock | `3` |
| Wall clock (s) | `196` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Adoption mode: standard-iterative (signal: plan/_archive/0000003-coverage-catalogue-2026-12-21 exists). Version 0.4.0. (2026-12-21T09:55:32Z) (2026-12-21T09:55:32Z)
- Backlog pickup: 0 entries. (2026-12-21T09:55:32Z) (2026-12-21T09:55:32Z)
- P0 exchange (problem): Q: what does this row deliver? / A: one catalogue journey in isolated Chromium, with redacted, bounded, hashed evidence stored as an observation (source: roadmap row 4, brief 5.2, 10, 11). (2026-12-21T09:55:32Z) (2026-12-21T09:55:32Z)
- P0 exchange (decomposition): Q: fit the 8-point budget? / A: redaction rules (M, 2), observation recording and stores (M, 3), browser journey runner and discovery run (M, 3). (2026-12-21T09:55:32Z) (2026-12-21T09:55:32Z)
- P0 exchange (storage): Q: where do artefacts go? / A: a content-addressed file store behind an EvidenceStore port. An S3 adapter waits for row 8 (source: brief 7, discovery). (2026-12-21T09:55:32Z) (2026-12-21T09:55:32Z)
- P0 exchange (browser): Q: which browsers? / A: Chromium through playwright 1.66.1. Firefox and WebKit selections record unsupported-browser until a later row (source: brief 7). (2026-12-21T09:55:32Z) (2026-12-21T09:55:32Z)
- P0 exchange (security): Q: how are hosts enforced? / A: a context route aborts every request whose URL fails isHostAllowed and records a security event (source: brief 10). (2026-12-21T09:55:32Z) (2026-12-21T09:55:32Z)
- P0 exchange (nfr): Q: measurable targets? / A: a journey stops at 30 seconds. Evidence holds at most 50 console lines, 50 requests, 2,048 characters per text, and a 2 MB screenshot. (2026-12-21T09:55:32Z) (2026-12-21T09:55:32Z)
- Scope Lock (first-run path): an empty evidence folder and schema fill on the first run. The same screenshot bytes store once [source: agent] (2026-12-21T09:55:32Z) (2026-12-21T09:55:33Z)
- Scope Lock (error path): a blocked host, a timeout, or a crashed page still stores an observation with its outcome [source: agent] (2026-12-21T09:55:33Z) (2026-12-21T09:55:33Z)
- Scope Lock (cross-session continuity): observations and artefacts outlive the worker, so triage in row 5 reads them later [source: agent] (2026-12-21T09:55:33Z) (2026-12-21T09:55:33Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-21T09:55:33Z) (2026-12-21T09:55:33Z)
- Scope Lock (happy path): discovery runs a selected entry in fresh Chromium and stores a redacted observation with hashed artefacts [source: agent] (2026-12-21T09:55:49Z) (2026-12-21T09:55:49Z)
- Design confirmed: agent (2026-12-21T09:57:17Z)
- Run speed: standard (2026-12-21T09:57:17Z) (2026-12-21T09:57:17Z)
- Baseline: clean clone of 30a2cad ran pnpm check with PostgreSQL. 744 passed, 0 failed (2026-12-21T09:57:31Z) (2026-12-21T09:57:31Z)
- Complete: P0 (2026-12-21T09:57:31Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-21T09:57:31Z` |
| End | `2026-12-21T10:01:16Z` |
| Wall clock | `3` |
| Wall clock (s) | `225` |
| Model tier | primary |
| Skills loaded | ravintio-north-star,ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P1 (2026-12-21T10:01:16Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-21T10:01:16Z` |
| End | `2026-12-21T10:28:21Z` |
| Wall clock | `27` |
| Wall clock (s) | `1625` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- In progress: REQ-011 test-writer (2026-12-21T10:01:36Z) (2026-12-21T10:01:36Z)
- RED: REQ-011 (2026-12-21T10:02:56Z)
- Done: REQ-011 test-writer (code, haiku, low, 2026-12-21T10:02:56Z)
- In progress: REQ-011 implementer (2026-12-21T10:02:56Z)
- GREEN: REQ-011 (2026-12-21T10:04:10Z)
- Done: REQ-011 implementer (code, haiku, low, 2026-12-21T10:04:10Z)
- In progress: REQ-011 refactor (2026-12-21T10:04:10Z)
- Done: REQ-011 refactor (code, haiku, low, 2026-12-21T10:09:10Z)
- Improve: REQ-011: cycle 1: the URL rule now redacts fragment pairs and path tokens (2026-12-21T10:09:10Z)
- Improve: REQ-011: cycle 2: no change worth making (2026-12-21T10:09:10Z)
- Tests run: REQ-011: test-req-011-redaction-rules.test.ts, domain project 663 passed, domain mutation 95.15 (2026-12-21T10:09:10Z)
- Deviation: REQ-011 also redacts URL fragment pairs and path tokens. The design redaction table now lists both (2026-12-21T10:09:16Z)
- In progress: REQ-012 test-writer (2026-12-21T10:09:20Z)
- RED: REQ-012 (2026-12-21T10:11:50Z)
- Done: REQ-012 test-writer (code, haiku, low, 2026-12-21T10:11:50Z)
- In progress: REQ-012 implementer (2026-12-21T10:11:50Z)
- GREEN: REQ-012 (2026-12-21T10:13:37Z)
- Done: REQ-012 implementer (code, haiku, low, 2026-12-21T10:13:37Z)
- In progress: REQ-012 refactor (2026-12-21T10:13:37Z)
- Done: REQ-012 refactor (code, haiku, low, 2026-12-21T10:17:01Z)
- Improve: REQ-012: cycle 1: recordObservation refuses unparseable timestamps (2026-12-21T10:17:01Z)
- Improve: REQ-012: cycle 2: no change worth making (2026-12-21T10:17:01Z)
- Tests run: REQ-012: four test-req-012 files, full suite 841 passed, domain mutation 95.36, application 89.14 (2026-12-21T10:17:02Z)
- In progress: REQ-013 test-writer (2026-12-21T10:17:26Z)
- RED: REQ-013 (2026-12-21T10:18:57Z)
- Done: REQ-013 test-writer (code, sonnet, low, 2026-12-21T10:18:57Z)
- In progress: REQ-013 implementer (2026-12-21T10:18:57Z)
- Rework: REQ-013 (test-writer): AC-3 picked a WebKit second run and two checks read an advancing clock (2026-12-21T10:21:16Z)
- GREEN: REQ-013 (2026-12-21T10:21:16Z)
- Done: REQ-013 implementer (code, sonnet, low, 2026-12-21T10:21:16Z)
- In progress: REQ-013 refactor (2026-12-21T10:21:16Z)
- Improve: REQ-013: cycle 1: the runner blocks foreign WebSockets and keeps evidence when a screenshot fails (2026-12-21T10:22:09Z)
- RED: U4 (docs, 2026-12-21T10:22:32Z)
- GREEN: U4 (docs, 2026-12-21T10:24:02Z)
- Done: U4 (docs, inline, none, 2026-12-21T10:24:02Z)
- Done: REQ-013 refactor (code, haiku, low, 2026-12-21T10:26:41Z)
- Improve: REQ-013: cycle 2: no change worth making (2026-12-21T10:26:41Z)
- Tests run: REQ-013: three test-req-013 files and the toolchain test, 869 passed, application mutation 90.94, domain 95.50 (2026-12-21T10:26:41Z)
- Tests run: full suite: 869 passed, 0 failed (2026-12-21T10:28:21Z)
- Complete: P2 (2026-12-21T10:28:21Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-21T10:28:21Z` |
| End | `2026-12-21T10:34:05Z` |
| Wall clock | `5` |
| Wall clock (s) | `344` |
| Model tier | primary |
| Skills loaded | ravintio-implement,ravintio-test-writer,ravintio-implementer,ravintio-refactor |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Tests run: clean clone: pnpm check 869 passed, 0 failed, mutation domain 95.38 and application 90.94, audit 0 advisories (2026-12-21T10:30:12Z)
- P3 report: verification-report.md, 11 checks verified (2026-12-21T10:30:59Z)
- Rework: REQ-012 (implementer): FileEvidenceStore wrote in place, so a cut-off write could keep a partial file (2026-12-21T10:33:36Z)
- Docs edit pass: 8 docs reviewed, 4 edited, 1 cycle, prose-check exit 0 (2026-12-21T10:33:36Z)
- Tests run: full suite after the rework: 869 passed, 0 failed (2026-12-21T10:33:49Z)
- Complete: P3 (2026-12-21T10:34:05Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-21T10:34:05Z` |
| End | `2026-12-21T10:38:29Z` |
| Wall clock | `4` |
| Wall clock (s) | `264` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 4 (2026-12-21T10:34:20Z)
- Complete: P4 (2026-12-21T10:34:20Z)

- P4 closed: 2026-12-21T10:38:29Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `44` |
| Total wall clock (s) | `2654` |
| Total agents spawned | `0` |
| Total MCP calls | `0` |
| Phases using parallelism | `0` |
| Primary tier agent calls | `0` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `4` |
| Phases skipped | `none` |
- CI duration: 32s (run 50781669778, 2026-12-21T10:38:55Z)
- Merged: PR #4 (2026-12-21T10:38:29Z)
