---
title: "Build Log - 0000011-fix-check-sandbox"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000011-fix-check-sandbox

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000011-fix-check-sandbox` |
| Pipeline start | `2026-12-25T13:35:59Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-25T13:35:59Z` |
| End | `2026-12-25T13:40:43Z` |
| Wall clock | `4` |
| Wall clock (s) | `284` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: started clean-clone pnpm check on f45ad7f, output /tmp/claude-0/s/494010184708/scratchpad/base-11.log (2026-12-25T13:36:27Z) (2026-12-25T13:36:27Z)
- Backlog: 0000017 pulled in, the run edits the same component docs (2026-12-25T13:38:43Z) (2026-12-25T13:38:43Z)
- Backlog: 0000018 left for row 16, which reruns triage (2026-12-25T13:38:43Z) (2026-12-25T13:38:43Z)
- Adoption mode: standard-iterative, signal plan/_archive/0000016-lint-and-resilience-tests-2026-12-25/ (2026-12-25T13:38:43Z) (2026-12-25T13:38:43Z)
- Version: 0.13.0, minor bump from 0.12.0 (2026-12-25T13:39:47Z) (2026-12-25T13:39:47Z)
- P0 exchange (problem): Q: what does this row deliver? / A: a fix check with no network, resource limits, and no root, plus its runbook (source: roadmap row 13, brief section 10) (2026-12-25T13:39:47Z) (2026-12-25T13:39:47Z)
- P0 exchange (sandbox): Q: which sandbox? / A: util-linux namespaces and rlimits, because the host has no container daemon and the trial run confined sh (source: trial run) (2026-12-25T13:39:47Z) (2026-12-25T13:39:47Z)
- P0 exchange (root): Q: what if the worker runs as root? / A: it needs a runAs user, or the check never starts (source: agent, good practice) (2026-12-25T13:39:47Z) (2026-12-25T13:39:48Z)
- P0 exchange (memory): Q: an address space limit? / A: an option with no default, because 4 GiB stopped Node WebAssembly in the trial (source: trial run) (2026-12-25T13:39:47Z) (2026-12-25T13:39:48Z)
- P0 exchange (nfr): Q: measurable targets? / A: under 500 ms overhead, 0 connections, mutation 90 for domain and 80 for application (2026-12-25T13:39:47Z) (2026-12-25T13:39:48Z)
- Scope Lock (happy path): the check runs unprivileged with no network, fails before the fix and passes after it [source: agent] (2026-12-25T13:39:47Z) (2026-12-25T13:39:48Z)
- Scope Lock (first-run path): probeCheckSandbox reports ready or unavailable with the reason [source: agent] (2026-12-25T13:39:47Z) (2026-12-25T13:39:48Z)
- Scope Lock (cross-session continuity): a finding that a sandbox error left InProgress stays fixable [source: agent] (2026-12-25T13:39:47Z) (2026-12-25T13:39:48Z)
- Scope Lock (error path): a refused namespace gives a workspace error and frees the lease. A fork loop hits the process limit [source: agent] (2026-12-25T13:39:55Z) (2026-12-25T13:39:55Z)
- Scope Lock complete. All four scenario paths captured (2026-12-25T13:39:55Z) (2026-12-25T13:39:55Z)
- Design confirmed: agent (2026-12-25T13:39:55Z) (2026-12-25T13:39:55Z)
- Run speed: standard (2026-12-25T13:39:55Z) (2026-12-25T13:39:55Z)
- Baseline check: 1730 passed, 1 skipped guard, 0 failed on 55adbc8. Mutation: domain 96.45, application 94.90 (2026-12-25T13:40:43Z)
- Complete: P0 (2026-12-25T13:40:43Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-25T13:40:43Z` |
| End | `2026-12-25T13:43:20Z` |
| Wall clock | `2` |
| Wall clock (s) | `157` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Dependencies: none new. util-linux 2.39.3 on this host provides unshare, setpriv, and prlimit (2026-12-25T13:43:20Z)
- Consistency check: clean (2026-12-25T13:43:20Z)
- Complete: P1 (2026-12-25T13:43:20Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-25T13:43:20Z` |
| End | `2026-12-25T13:55:15Z` |
| Wall clock | `11` |
| Wall clock (s) | `715` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `2` |
| Notes | `none` |
- OS gap: the session folder /tmp/claude-0 had mode 700, so user 65534 could not run Node. The agent set mode 711 on this host only (2026-12-25T13:43:30Z)
- RED: U1 (2026-12-25T13:44:09Z)
- GREEN: U1 (2026-12-25T13:45:16Z)
- Done: U1 (code, primary, low, 2026-12-25T13:45:16Z)
- OS gap: the host resets /tmp/claude-0 to mode 700, so the mode 711 change did not hold. The REQ-044 test helper picks a Node that user 65534 can reach, /usr/local/bin/node on this host (2026-12-25T13:45:16Z)
- Tests run: REQ-044: src/repository/test/test-req-044-check-sandbox.test.ts, 18 passed with REQUIRE_SANDBOX=1 (2026-12-25T13:45:16Z) (2026-12-25T13:45:16Z)
- RED: U3 (2026-12-25T13:45:31Z)
- GREEN: U3 (2026-12-25T13:45:39Z)
- Done: U3 (code, primary, low, 2026-12-25T13:45:39Z)
- Tests run: REQ-046: test-req-046-sandbox-in-ci, test-req-039-ci-pins, test-req-033-secret-scan, req-001-toolchain, 25 passed, 4 gitleaks guards skipped (2026-12-25T13:45:39Z) (2026-12-25T13:45:39Z)
- RED: U2 (2026-12-25T13:46:12Z)
- GREEN: U2 (2026-12-25T13:46:44Z)
- Done: U2 (code, primary, low, 2026-12-25T13:46:44Z)
- Tests run: REQ-045: the repository project with REQUIRE_SANDBOX=1, test-req-025, test-req-044, test-req-045, and the GitHub host tests, 50 passed (2026-12-25T13:46:44Z) (2026-12-25T13:46:44Z)
- RED: U4 (2026-12-25T13:47:37Z)
- Rework: REQ-044 (U2): a sandbox that could not start read as a failed check, so runCheck now probes first and throws (2026-12-25T13:49:26Z) (2026-12-25T13:49:26Z)
- GREEN: U4 (2026-12-25T13:51:05Z)
- Done: U4 (docs, primary, low, 2026-12-25T13:51:05Z)
- Deviation: REQ-044 runCheck probes the sandbox before each check, so a sandbox that cannot start gives a check error (2026-12-25T13:51:05Z) (2026-12-25T13:51:05Z)
- Deviation: the docs hook needs a manifest for each doc, so the runbook manifest is docs/manifest/runbooks/fix-check-sandbox.md.yml, not a folder manifest (2026-12-25T13:51:05Z) (2026-12-25T13:51:05Z)
- Deviation: ADR-0013 keeps its text and gains a Revision section, because docs-check refuses a rewritten ADR (2026-12-25T13:51:05Z) (2026-12-25T13:51:05Z)
- Backlog: 0000019 filed for evidence retention and an S3 adapter, the two row 8 items no row holds (2026-12-25T13:51:05Z) (2026-12-25T13:51:05Z)
- Tests run: full suite: 1764 passed, 0 failed, 1 skipped guard, with REQUIRE_SANDBOX=1. Mutation: domain 96.45, application 94.90 (2026-12-25T13:55:14Z) (2026-12-25T13:55:15Z)
- Complete: P2 (2026-12-25T13:55:15Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-25T13:55:15Z` |
| End | `2026-12-25T14:12:09Z` |
| Wall clock | `16` |
| Wall clock (s) | `1014` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `2` |
| MCP calls | `0` |
| Parallel task batches | `1` |
| Notes | `none` |
- Rework: REQ-044 (U1): the check could plant .git hooks that the worker runs, so the sandbox hides .git (2026-12-25T13:59:18Z) (2026-12-25T13:59:18Z)
- Rework: REQ-045 (U2): the check could rewrite a file after the policy check, so the push restores it (2026-12-25T13:59:18Z) (2026-12-25T13:59:18Z)
- RED: U1 (2026-12-25T13:59:26Z)
- GREEN: U1 (2026-12-25T14:00:50Z)
- Done: U1 (code, primary, low, 2026-12-25T14:00:50Z)
- Tests run: REQ-044, REQ-045: test-req-044-check-sandbox, test-req-045-unprivileged-check-user, test-req-025-repository-adapters (2026-12-25T14:00:50Z) (2026-12-25T14:00:50Z)
- Deviation: REQ-044 and REQ-045: the sandbox covers .git and drops capabilities, and the push restores written files (2026-12-25T14:01:13Z) (2026-12-25T14:01:13Z)
- RED: U2 (2026-12-25T14:01:55Z)
- Rework: REQ-045 (U2): the restore rejected a file at the clone root, found by a hostile check run (2026-12-25T14:02:22Z) (2026-12-25T14:02:22Z)
- GREEN: U2 (2026-12-25T14:02:22Z)
- Done: U2 (code, primary, low, 2026-12-25T14:02:22Z)
- RED: U1 (2026-12-25T14:03:47Z)
- Rework: REQ-044 (U1): the check reached the local PostgreSQL socket, so the sandbox covers the socket folders (2026-12-25T14:04:30Z) (2026-12-25T14:04:30Z)
- GREEN: U1 (2026-12-25T14:04:30Z)
- Done: U1 (code, primary, low, 2026-12-25T14:04:30Z)
- Tests run: full suite: clean clone of 0ae48b6, 1769 passed, 0 failed, 1 skipped guard (2026-12-25T14:12:09Z) (2026-12-25T14:12:09Z)
- Docs edit pass: 2 cycles, 5 fixes, prose-check exit 0 (2026-12-25T14:12:09Z) (2026-12-25T14:12:09Z)
- Complete: P3 (2026-12-25T14:12:09Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-25T14:12:09Z` |
| End | `2026-12-25T14:20:14Z` |
| Wall clock | `8` |
| Wall clock (s) | `485` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 17 (2026-12-25T14:12:31Z) (2026-12-25T14:12:31Z)
- Complete: P4 (2026-12-25T14:12:31Z)

- P4 closed: 2026-12-25T14:20:14Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `44` |
| Total wall clock (s) | `2655` |
| Total agents spawned | `2` |
| Total MCP calls | `0` |
| Phases using parallelism | `2` |
| Primary tier agent calls | `2` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `17` |
| Phases skipped | `none` |
- CI duration: 27s (run 51797935226, 2026-12-25T14:20:33Z)
- Merged: PR #13 (2026-12-25T14:20:14Z)
