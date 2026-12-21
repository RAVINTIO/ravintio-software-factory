---
title: "Build Log - 0000002-durable-workflow-store"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000002-durable-workflow-store

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000002-durable-workflow-store` |
| Pipeline start | `2026-12-21T08:51:41Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-21T08:51:41Z` |
| End | `2026-12-21T08:54:19Z` |
| Wall clock | `2` |
| Wall clock (s) | `158` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: clean clone of c6d23f8 ran pnpm install and pnpm check. 495 passed, 0 failed (2026-12-21T08:53:21Z) (2026-12-21T08:53:21Z)
- Adoption mode: standard-iterative (signal: plan/_archive/0000001-walking-skeleton-2026-12-21 exists). Version 0.2.0. (2026-12-21T08:53:21Z)
- Backlog pickup: 0 entries. (2026-12-21T08:53:21Z)
- P0 exchange (problem): Q: what does this row deliver? / A: PostgreSQL storage for findings, events, and idempotency records, plus work leases with expiry (source: roadmap row 2, brief 6 and 11). (2026-12-21T08:53:34Z)
- P0 exchange (decomposition): Q: fit the 8-point budget? / A: lease policy in domain (M, 2), lease use cases and fake (M, 2), PostgreSQL adapters with migrations and CI service (L, 4). (2026-12-21T08:53:34Z)
- P0 exchange (stack): Q: driver and database? / A: pg 8.23.1 with plain SQL and no ORM. CI uses postgres:19. Local tests use the PostgreSQL 16 server in the container (source: north star, discovery). (2026-12-21T08:53:34Z)
- P0 exchange (ownership): Q: who owns the tables? / A: application owns the data per ADR-0004. A new adapters component implements the ports and holds the SQL (source: ADR-0004, brief 8). (2026-12-21T08:53:34Z)
- P0 exchange (leases): Q: where do lease rules live? / A: a pure decideLease in domain, under the 90 mutation gate. Fixer enforcement of leases waits for row 7 (source: brief 5.4, 12). (2026-12-21T08:53:34Z)
- P0 exchange (tests): Q: how do tests reach PostgreSQL? / A: DATABASE_URL. CI sets REQUIRE_DATABASE=1, so a missing database fails the run there (source: brief 12). (2026-12-21T08:53:34Z)
- P0 exchange (nfr): Q: measurable targets? / A: a commit of one transition takes under 50 ms p95 on the CI database. Concurrent commits of one version leave exactly one winner. (2026-12-21T08:53:35Z)
- P0 exchange (security): Q: auth and data class? / A: the database URL comes from the environment, never from code. Parameterised SQL only. Data class internal (source: brief 10). (2026-12-21T08:53:35Z)
- Scope Lock (happy path): a candidate and its transitions commit to PostgreSQL. A fixer acquires a lease, renews it, and releases it [source: agent] (2026-12-21T08:53:35Z)
- Scope Lock (first-run path): an empty database gets its schema from the migrate step, which is safe to repeat [source: agent] (2026-12-21T08:53:35Z)
- Scope Lock (error path): a stale version or a lease held by another worker returns a conflict. Nothing partial stays in the database [source: agent] (2026-12-21T08:53:35Z)
- Scope Lock (cross-session continuity): a crashed worker loses nothing committed. Its lease expires, so another worker can claim the finding [source: agent] (2026-12-21T08:53:35Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-21T08:53:35Z)
- Design confirmed: agent (2026-12-21T08:54:18Z)
- Run speed: standard (2026-12-21T08:54:18Z) (2026-12-21T08:54:18Z)
- Complete: P0 (2026-12-21T08:54:19Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-21T08:54:19Z` |
| End | `2026-12-21T08:56:38Z` |
| Wall clock | `2` |
| Wall clock (s) | `139` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Version: pg 8.23.1 latest at registry.npmjs.org (2026-12-21T08:56:38Z) (2026-12-21T08:56:38Z)
- Version: @types/pg 8.23.1 latest at registry.npmjs.org (2026-12-21T08:56:38Z) (2026-12-21T08:56:38Z)
- Complete: P1 (2026-12-21T08:56:38Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-21T08:56:38Z` |
| End | `2026-12-21T09:11:48Z` |
| Wall clock | `15` |
| Wall clock (s) | `910` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- In progress: REQ-005 test-writer (2026-12-21T08:58:11Z) (2026-12-21T08:58:11Z)
- RED: REQ-005 (2026-12-21T08:58:51Z)
- Done: REQ-005 test-writer (code, haiku, low, 2026-12-21T08:58:51Z)
- In progress: REQ-005 implementer (2026-12-21T08:58:51Z) (2026-12-21T08:58:51Z)
- GREEN: REQ-005 (2026-12-21T08:59:24Z)
- Done: REQ-005 implementer (code, haiku, low, 2026-12-21T08:59:24Z)
- In progress: REQ-005 refactor (2026-12-21T08:59:24Z) (2026-12-21T08:59:24Z)
- Done: REQ-005 refactor (code, haiku, low, 2026-12-21T09:00:09Z)
- Improve: REQ-005: cycle 1: no change worth making, mutation 100 (2026-12-21T09:00:09Z) (2026-12-21T09:00:09Z)
- Tests run: REQ-005: test-req-005-lease-policy.test.ts, 491 passed, mutation 100 (2026-12-21T09:00:09Z) (2026-12-21T09:00:09Z)
- In progress: REQ-006 test-writer (2026-12-21T09:00:35Z) (2026-12-21T09:00:35Z)
- RED: REQ-006 (2026-12-21T09:01:44Z)
- Done: REQ-006 test-writer (code, haiku, low, 2026-12-21T09:01:44Z)
- In progress: REQ-006 implementer (2026-12-21T09:01:44Z) (2026-12-21T09:01:44Z)
- GREEN: REQ-006 (2026-12-21T09:02:49Z)
- Done: REQ-006 implementer (code, haiku, low, 2026-12-21T09:02:49Z)
- In progress: REQ-006 refactor (2026-12-21T09:02:49Z) (2026-12-21T09:02:49Z)
- Done: REQ-006 refactor (code, haiku, low, 2026-12-21T09:03:44Z)
- Improve: REQ-006: cycle 1: no change worth making, leases.ts mutation 100 (2026-12-21T09:03:44Z) (2026-12-21T09:03:44Z)
- Tests run: REQ-006: test-req-006-lease-use-cases.test.ts, 55 passed, mutation 95.57 (2026-12-21T09:03:44Z) (2026-12-21T09:03:44Z)
- In progress: REQ-007 test-writer (2026-12-21T09:04:18Z) (2026-12-21T09:04:18Z)
- RED: REQ-007 (2026-12-21T09:06:24Z)
- Done: REQ-007 test-writer (code, haiku, low, 2026-12-21T09:06:24Z)
- In progress: REQ-007 implementer (2026-12-21T09:06:24Z) (2026-12-21T09:06:24Z)
- GREEN: REQ-007 (2026-12-21T09:08:23Z)
- Done: REQ-007 implementer (code, haiku, low, 2026-12-21T09:08:23Z)
- In progress: REQ-007 refactor (2026-12-21T09:08:23Z) (2026-12-21T09:08:23Z)
- Done: REQ-007 refactor (code, haiku, low, 2026-12-21T09:09:10Z)
- Improve: REQ-007: cycle 1: no change worth making, guarded writes hold under the 10-way race (2026-12-21T09:09:10Z) (2026-12-21T09:09:10Z)
- Tests run: REQ-007: postgres adapter and in-memory contract tests, 35 passed (2026-12-21T09:09:10Z) (2026-12-21T09:09:11Z)
- RED: U4 (docs, 2026-12-21T09:10:13Z)
- GREEN: U4 (docs, 2026-12-21T09:10:43Z)
- Done: U4 (docs, inline, none, 2026-12-21T09:10:43Z)
- Deviation: the agent wrote the adapters package scaffold and the CI service inline. Both are config, and the toolchain test guards them (2026-12-21T09:11:48Z) (2026-12-21T09:11:48Z)
- Deviation: the data contract now names the migration file 0001-initial-schema.sql, the file that exists (2026-12-21T09:11:48Z) (2026-12-21T09:11:48Z)
- Self-correction: local PostgreSQL stopped when the scratchpad lost its permissions. The agent moved its data dir to /var/tmp (2026-12-21T09:11:48Z) (2026-12-21T09:11:48Z)
- Tests run: full suite: 581 passed, 0 failed, mutation domain 100 and application 95.57 (2026-12-21T09:11:48Z) (2026-12-21T09:11:48Z)
- Complete: P2 (2026-12-21T09:11:48Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-21T09:11:48Z` |
| End | `2026-12-21T09:15:49Z` |
| Wall clock | `4` |
| Wall clock (s) | `241` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Report: verification-report.md committed (2026-12-21T09:13:10Z) (2026-12-21T09:13:10Z)
- Docs edit pass: 10 changes in 7 docs, 2 cycles, prose-check exit 0 (2026-12-21T09:15:27Z) (2026-12-21T09:15:27Z)
- Accepted: every criterion verified or not-verifiable with a reason, no open critical or high finding (2026-12-21T09:15:49Z) (2026-12-21T09:15:49Z)
- Complete: P3 (2026-12-21T09:15:49Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-21T09:15:49Z` |
| End | `2026-12-21T09:18:27Z` |
| Wall clock | `2` |
| Wall clock (s) | `158` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 1 (P2: local PostgreSQL data dir moved out of the scratchpad) (2026-12-21T09:16:07Z) (2026-12-21T09:16:07Z)
- Complete: P4 (2026-12-21T09:16:07Z)

- P4 closed: 2026-12-21T09:18:27Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `26` |
| Total wall clock (s) | `1606` |
| Total agents spawned | `0` |
| Total MCP calls | `0` |
| Phases using parallelism | `0` |
| Primary tier agent calls | `0` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `1` |
| Phases skipped | `none` |
- CI duration: 33s (run 50768152264, 2026-12-21T09:18:47Z)
- Merged: PR #2 (2026-12-21T09:18:27Z)
