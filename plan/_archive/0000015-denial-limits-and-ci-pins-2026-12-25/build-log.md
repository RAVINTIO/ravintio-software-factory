---
title: "Build Log - 0000015-denial-limits-and-ci-pins"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000015-denial-limits-and-ci-pins

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000015-denial-limits-and-ci-pins` |
| Pipeline start | `2026-12-25T12:18:37Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-25T12:18:37Z` |
| End | `2026-12-25T12:23:02Z` |
| Wall clock | `4` |
| Wall clock (s) | `265` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: clean clone of 75971aa started, output at the scratchpad base-15.log (2026-12-25T12:21:45Z)
- Adoption mode: standard-iterative (signal: plan/_archive/0000010-operator-identity-and-cost-limits-2026-12-25 exists). Version 0.11.0 (2026-12-25T12:21:45Z)
- Backlog pickup: 0 entries (2026-12-25T12:21:45Z)
- P0 exchange (problem): Q: what does this row deliver? / A: a limit on stored security events, their retention, a pinned gitleaks binary in CI, and a weekly mutation run (source: roadmap row 11) (2026-12-25T12:21:45Z)
- P0 exchange (denial limit): Q: what does the rate limit bound? / A: stored security events for each actor or journey entry, at 100 in 60 minutes. Each event over the limit counts on a metric (source: S-005) (2026-12-25T12:21:45Z)
- P0 exchange (retention): Q: who removes old events? / A: a human-only prune with a floor of 90 days, like checkpoint pruning (source: ADR-0028) (2026-12-25T12:21:46Z)
- P0 exchange (go pin): Q: how does CI pin gitleaks? / A: it downloads the release archive and checks its SHA-256, so CI needs no Go toolchain (source: S-001) (2026-12-25T12:21:46Z)
- P0 exchange (mutation): Q: what does the weekly campaign run? / A: the full StrykerJS run of domain and application on main each week, and on demand (source: brief section 12) (2026-12-25T12:21:46Z)
- P0 exchange (nfr): Q: measurable targets? / A: exactly 100 stored events for each subject in a window, a 90-day floor, and mutation 90 for domain and 80 for application (2026-12-25T12:21:46Z)
- Scope Lock (happy path): an actor's first denial lands in security_events, and a listed operator prunes events older than 90 days [source: agent] (2026-12-25T12:21:46Z)
- Scope Lock (first-run path): an empty table counts 0 for every subject, so the first event lands [source: agent] (2026-12-25T12:21:46Z)
- Scope Lock (cross-session continuity): the count reads stored events, so a restart keeps the window [source: agent] (2026-12-25T12:21:46Z)
- Scope Lock (error path): the 101st event in the window lands nowhere and counts on a metric. A prune under 90 days gets invalid-command, and an unlisted actor gets denied [source: agent] (2026-12-25T12:21:46Z)
- Scope Lock complete. All four scenario paths captured (2026-12-25T12:21:46Z)
- Design confirmed: agent (2026-12-25T12:22:47Z)
- Run speed: standard (2026-12-25T12:22:47Z)
- Baseline check: 1612 passed, 1 skipped guard, 0 failed on 75971aa. Mutation: domain 96.62, application 94.67 (2026-12-25T12:22:56Z)
- Complete: P0 (2026-12-25T12:22:56Z)
- Complete: P0 (2026-12-25T12:23:02Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-25T12:23:02Z` |
| End | `2026-12-25T12:25:46Z` |
| Wall clock | `2` |
| Wall clock (s) | `164` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P1 (2026-12-25T12:25:46Z)
- Complete: P1 (2026-12-25T12:25:46Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-25T12:25:46Z` |
| End | `2026-12-25T12:37:29Z` |
| Wall clock | `11` |
| Wall clock (s) | `703` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `5` |
| MCP calls | `0` |
| Parallel task batches | `2` |
| Notes | `none` |
- RED: REQ-039 (2026-12-25T12:26:46Z)
- GREEN: REQ-039 (2026-12-25T12:27:17Z)
- Tests run: REQ-039: src/quality-gates/test/test-req-039-ci-pins.test.ts, test-req-033-secret-scan.test.ts. The install step ran locally: the pinned checksum passed, a wrong one failed with no binary (2026-12-25T12:27:17Z)
- Done: REQ-039 (code, inline, low, 2026-12-25T12:27:17Z)
- RED: REQ-037 (2026-12-25T12:28:43Z)
- RED: REQ-038 (2026-12-25T12:28:44Z)
- GREEN: REQ-037 (2026-12-25T12:29:40Z)
- Tests run: REQ-037: application, test-support, and adapters projects on PostgreSQL, REQ-038 files left out, 501 passed (2026-12-25T12:29:40Z)
- Done: REQ-037 (code, primary, low, 2026-12-25T12:29:40Z)
- GREEN: REQ-038 (2026-12-25T12:30:46Z)
- Deviation: REQ-038 (U2): pruneSecurityEvents lives in security-retention.ts, not security-events.ts, so telemetry.ts and the retention code import no cycle. The requirement now names the file (2026-12-25T12:30:46Z)
- Tests run: REQ-038: application, test-support, and adapters projects on PostgreSQL, 527 passed (2026-12-25T12:30:46Z)
- Done: REQ-038 (code, primary, low, 2026-12-25T12:30:46Z)
- Improve: REQ-037 and REQ-038: cycle 1: security-events.ts 100, security-retention.ts 96.15, telemetry.ts 100. Two survivors dropped telemetry attributes. A new test pins them (2026-12-25T12:31:53Z)
- Done: REQ-037 refactor (code, primary, low, 2026-12-25T12:31:53Z)
- Done: REQ-038 refactor (code, primary, low, 2026-12-25T12:31:53Z)
- RED: U4 (2026-12-25T12:33:33Z)
- GREEN: U4 (2026-12-25T12:33:43Z)
- Done: U4 (docs, sonnet, low, 2026-12-25T12:33:43Z)
- In progress: full suite run (2026-12-25T12:33:43Z)
- Tests run: full suite: 1674 passed, 0 failed, 1 skipped guard. Secret scan: no leaks. Mutation: domain 96.62, application 94.97 (2026-12-25T12:37:28Z)
- Complete: P2 (2026-12-25T12:37:29Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-25T12:37:29Z` |
| End | `2026-12-25T12:41:54Z` |
| Wall clock | `4` |
| Wall clock (s) | `265` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `2` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Docs edit pass: 2 cycles, 4 fixes, prose-check exit 0 (2026-12-25T12:40:31Z)
- Clean clone: 68 files, 1674 passed, 1 skipped guard, 0 failed. Secret scan: no leaks. Mutation: domain 96.62, application 94.97. Baseline check: no new failures (2026-12-25T12:41:54Z)
- Audit: pnpm audit, 0 vulnerabilities. Archetype gates: none installed (2026-12-25T12:41:54Z)
- Accepted: four checks verified, the weekly workflow not-verifiable before the merge, no critical or high finding (2026-12-25T12:41:54Z)
- Complete: P3 (2026-12-25T12:41:54Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-25T12:41:54Z` |
| End | `2026-12-25T12:53:36Z` |
| Wall clock | `11` |
| Wall clock (s) | `702` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 6 (2026-12-25T12:42:07Z)
- Complete: P4 (2026-12-25T12:42:07Z)

- P4 closed: 2026-12-25T12:53:36Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `7` |
| Total wall clock | `34` |
| Total wall clock (s) | `2099` |
| Total agents spawned | `7` |
| Total MCP calls | `0` |
| Phases using parallelism | `1` |
| Primary tier agent calls | `7` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `6` |
| Phases skipped | `none` |
- CI duration: 35s (run 51786898119, 2026-12-25T12:54:02Z)
- Merged: PR #11 (2026-12-25T12:53:36Z)
