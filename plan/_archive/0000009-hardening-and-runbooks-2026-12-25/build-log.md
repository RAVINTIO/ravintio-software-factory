---
title: "Build Log - 0000009-hardening-and-runbooks"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000009-hardening-and-runbooks

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000009-hardening-and-runbooks` |
| Pipeline start | `2026-12-25T11:09:07Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-25T11:09:07Z` |
| End | `2026-12-25T11:17:13Z` |
| Wall clock | `8` |
| Wall clock (s) | `486` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: clean clone of eebe4d2 started, output at the scratchpad baseline-9.log (2026-12-25T11:09:23Z)
- Baseline: clean clone of eebe4d2 ran 1424 tests, 0 failed. Mutation: domain 96.62, application 95.09. Baseline failures: none (2026-12-25T11:15:22Z)
- Adoption mode: standard-iterative (signal: plan/_archive/0000008-operations-and-observability-2026-12-25 exists). Version 0.9.0 (2026-12-25T11:15:22Z)
- Backlog pickup: 0 entries (2026-12-25T11:15:23Z)
- Roadmap: row 9 split into rows 9 to 11, then rows 12 and 13 added. Row 9 now holds 7 points (2026-12-25T11:15:23Z)
- P0 exchange (problem): Q: what does this row deliver? / A: a secret scan, a checkpoint credential check, checkpoint retention, and durable security events (source: roadmap row 9) (2026-12-25T11:15:23Z)
- P0 exchange (scanner): Q: which secret scanner? / A: gitleaks v8.30.1 with its default rules, installed through the Go module proxy (source: the human, memory) (2026-12-25T11:15:23Z)
- P0 exchange (fixtures): Q: allowlist test fixtures by path? / A: no. A path allowlist would hide a real secret in a test. Fixtures use test- values (2026-12-25T11:15:23Z)
- P0 exchange (credential check): Q: redact or refuse a step with a credential? / A: refuse. A redacted command would replay a different step (ADR-0024) (2026-12-25T11:15:23Z)
- P0 exchange (retention): Q: what does retention remove? / A: finished and failed checkpoints older than a cutoff. Control events stay as the audit trail (2026-12-25T11:15:23Z)
- P0 exchange (security events): Q: where do denied actions go? / A: a PostgreSQL table owned by application, with blocked request URLs redacted (2026-12-25T11:15:23Z)
- P0 exchange (nfr): Q: measurable targets? / A: domain mutation 90, application mutation 80, and no credential in any stored checkpoint or security event (2026-12-25T11:15:23Z)
- Scope Lock (happy path): pnpm check runs the secret scan. A clean step stores its checkpoint, and a denied action lands in PostgreSQL [source: agent] (2026-12-25T11:15:40Z)
- Scope Lock (first-run path): an empty checkpoint table prunes zero rows [source: agent] (2026-12-25T11:15:40Z)
- Scope Lock (cross-session continuity): security events and kept checkpoints survive a restart. Retention keeps a checkpoint that a newer replay names [source: agent] (2026-12-25T11:15:40Z)
- Scope Lock (error path): a planted key fails the scan. A step with a credential gets invalid-command, and a non-human prune gets denied [source: agent] (2026-12-25T11:15:40Z)
- Scope Lock complete. All four scenario paths captured (2026-12-25T11:15:40Z)
- Design confirmed: agent (2026-12-25T11:17:12Z)
- Run speed: standard (2026-12-25T11:17:12Z)
- Complete: P0 (2026-12-25T11:17:13Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-25T11:17:13Z` |
| End | `2026-12-25T11:20:16Z` |
| Wall clock | `3` |
| Wall clock (s) | `183` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Version: gitleaks v8.30.1 latest at proxy.golang.org (module github.com/zricethezav/gitleaks/v8) (2026-12-25T11:20:16Z)
- Consistency check: clean (2026-12-25T11:20:16Z)
- Complete: P1 (2026-12-25T11:20:16Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-25T11:20:16Z` |
| End | `2026-12-25T11:31:25Z` |
| Wall clock | `11` |
| Wall clock (s) | `669` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `7` |
| MCP calls | `0` |
| Parallel task batches | `4` |
| Notes | `none` |
- Batch 1: REQ-030, REQ-031, REQ-032, and REQ-033 test-writers in one parallel message. Each writes only its own test files. Model: sonnet, because each spans two or more components (2026-12-25T11:20:40Z)
- In progress: REQ-030, REQ-031, REQ-032, and REQ-033 test-writers (2026-12-25T11:20:40Z)
- RED: REQ-033 (2026-12-25T11:22:03Z)
- RED: REQ-030 (2026-12-25T11:22:13Z)
- RED: REQ-032 (2026-12-25T11:22:14Z)
- RED: REQ-031 (2026-12-25T11:22:21Z)
- GREEN: REQ-030 (2026-12-25T11:23:43Z)
- Tests run: REQ-030: domain req-030 and req-011, 58 passed. Application req-030 and req-027, 53 passed (2026-12-25T11:23:43Z)
- Done: REQ-030 (code, sonnet, low, 2026-12-25T11:23:43Z)
- GREEN: REQ-033 (2026-12-25T11:23:45Z)
- Tests run: REQ-033: quality-gates, 5 passed and 1 skipped guard. Domain req-001 toolchain passed. pnpm secrets: no leaks (2026-12-25T11:23:45Z)
- Done: REQ-033 (code, inline, low, 2026-12-25T11:23:45Z)
- Deviation: six items that docs deferred to row 9 now sit on rows 10, 13, and 14. The component docs name the new rows (2026-12-25T11:24:20Z)
- GREEN: REQ-031 (2026-12-25T11:24:38Z)
- Tests run: REQ-031: application req-031, req-027, and req-028, 80 passed. In-memory contract 15 passed. PostgreSQL contract 19 passed (2026-12-25T11:24:38Z)
- Done: REQ-031 (code, sonnet, low, 2026-12-25T11:24:38Z)
- GREEN: REQ-032 (2026-12-25T11:25:15Z)
- Tests run: REQ-032: req-032 in-memory 4, PostgreSQL 6, application 2, req-007 20, req-028 17, req-013 20 passed. tsc clean (2026-12-25T11:25:15Z)
- Done: REQ-032 (code, sonnet, low, 2026-12-25T11:25:15Z)
- Improve: REQ-030: cycle 1: redaction.ts mutation score 97.85. The two survivors need no change (2026-12-25T11:25:15Z)
- In progress: U5 living docs and an application mutation run on workers.ts and telemetry.ts. U5 writes docs only, so no file overlaps (2026-12-25T11:25:35Z)
- Improve: REQ-031 and REQ-032: cycle 1: workers.ts mutation score 96.41, telemetry.ts 100, application run 97.08. No change worth making (2026-12-25T11:27:02Z)
- Done: REQ-031 refactor (code, primary, low, 2026-12-25T11:27:03Z)
- RED: U5 (2026-12-25T11:27:03Z)
- GREEN: U5 (2026-12-25T11:27:04Z)
- Done: U5 (docs, sonnet, low, 2026-12-25T11:27:04Z)
- In progress: full suite run (2026-12-25T11:27:04Z)
- Done: REQ-030 refactor (code, primary, low, 2026-12-25T11:27:13Z)
- Done: REQ-032 refactor (code, primary, low, 2026-12-25T11:27:13Z)
- Done: REQ-033 refactor (code, primary, low, 2026-12-25T11:27:13Z)
- Tests run: full suite: 1493 passed, 0 failed, 1 skipped guard. Secret scan: no leaks. Mutation: domain 96.48, application 94.85 (2026-12-25T11:31:25Z)
- Complete: P2 (2026-12-25T11:31:25Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-25T11:31:25Z` |
| End | `2026-12-25T11:36:10Z` |
| Wall clock | `4` |
| Wall clock (s) | `285` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Docs edit pass: 3 cycles, 8 fixes, prose-check exit 0 (2026-12-25T11:35:36Z)
- Clean clone: 53 files, 1493 passed, 1 skipped guard, 0 failed. Secret scan: no leaks. Mutation: domain 96.53, application 94.85. Baseline check: no new failures (2026-12-25T11:36:10Z)
- Audit: pnpm audit, 0 vulnerabilities. Archetype gates: none installed (2026-12-25T11:36:10Z)
- Accepted: every criterion verified, no critical or high finding (2026-12-25T11:36:10Z)
- Complete: P3 (2026-12-25T11:36:10Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-25T11:36:10Z` |
| End | `2026-12-25T11:45:09Z` |
| Wall clock | `8` |
| Wall clock (s) | `539` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 5 (2026-12-25T11:36:33Z)
- Complete: P4 (2026-12-25T11:36:33Z)

- P4 closed: 2026-12-25T11:45:09Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `36` |
| Total wall clock (s) | `2162` |
| Total agents spawned | `8` |
| Total MCP calls | `0` |
| Phases using parallelism | `1` |
| Primary tier agent calls | `8` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `5` |
| Phases skipped | `none` |
- CI duration: 24s (run 51779028533, 2026-12-25T11:45:34Z)
- Merged: PR #9 (2026-12-25T11:45:09Z)
