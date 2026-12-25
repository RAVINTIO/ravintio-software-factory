---
title: "Roadmap"
north-star: "plan/north-star.md"
---
# Roadmap

> The agent writes this file from `plan/north-star.md` and keeps it current. The human may read it, reorder rows, or drop rows at any time. The agent reads it again before each feature pick.

## Features

Status takes `planned`, `active`, `shipped`, or `dropped`. The agent picks the first `planned` row in order.

| Order | Feature id | Title | Outcome towards the north star | Status | PR |
|-------|-----------|-------|-------------------------------|--------|----|
| 1 | 0000001-walking-skeleton | Walking skeleton | A TypeScript monorepo with CI, mutation gates, and a domain state machine that moves one finding from Candidate to PR open with in-memory fakes | shipped | [#1](https://github.com/ravintio/ravintio-software-factory/pull/1) |
| 2 | 0000002-durable-workflow-store | Durable workflow store | PostgreSQL holds transitions, audit events, leases, and idempotency keys, with transactional and retry-safe transitions | shipped | [#2](https://github.com/ravintio/ravintio-software-factory/pull/2) |
| 3 | 0000003-coverage-catalogue | Coverage catalogue | A versioned catalogue of journeys, roles, viewports, and allowed hosts that discovery selects from with a recorded rationale | shipped | [#3](https://github.com/ravintio/ravintio-software-factory/pull/3) |
| 4 | 0000004-browser-evidence-capture | Browser evidence capture | A discovery worker runs one catalogue journey in isolated Playwright, then stores bounded, redacted, hashed evidence as observations | shipped | [#4](https://github.com/ravintio/ravintio-software-factory/pull/4) |
| 5 | 0000005-triage-and-deduplication | Triage and deduplication | A triage worker normalises observations, computes a deterministic deduplication key, and promotes, rejects, or defers each one with a reason | shipped | [#5](https://github.com/ravintio/ravintio-software-factory/pull/5) |
| 6 | 0000006-model-gateway | Model gateway | A provider-neutral gateway validates every model output against a schema and records model, prompt version, cost, and failure | shipped | [#6](https://github.com/ravintio/ravintio-software-factory/pull/6) |
| 7 | 0000007-fixer-pull-request | Fixer to open pull request | A fixer leases one promoted finding, reproduces it in a sandbox, adds a regression test, and opens a linked pull request in a non-production repository | shipped | [#7](https://github.com/ravintio/ravintio-software-factory/pull/7) |
| 8 | 0000008-operations-and-observability | Operations and observability | Workers emit OpenTelemetry traces and metrics and support pause, drain, revoke, and replay from an audited checkpoint | shipped | [#8](https://github.com/ravintio/ravintio-software-factory/pull/8) |
| 9 | 0000009-hardening-and-runbooks | Hardening | A gitleaks secret scan in local checks and CI, a credential check and a retention rule for stored checkpoints, and a durable store for security events | shipped | [#9](https://github.com/ravintio/ravintio-software-factory/pull/9) |
| 10 | 0000010-operator-identity-and-cost-limits | Operator identity and cost limits | Human-only actions need an operator id from a directory that a human edits, and model calls stop at a spend limit over a time window | shipped | [#10](https://github.com/ravintio/ravintio-software-factory/pull/10) |
| 11 | 0000015-denial-limits-and-ci-pins | Denial limits and CI pins | Repeated denials hit a rate limit, security events age out, CI pins its Go version, and a weekly mutation campaign runs in CI | shipped | [#11](https://github.com/ravintio/ravintio-software-factory/pull/11) |
| 12 | 0000016-lint-and-resilience-tests | Lint and resilience tests | oxlint joins the check, and resilience and security tests cover each worker | shipped | [#12](https://github.com/ravintio/ravintio-software-factory/pull/12) |
| 13 | 0000011-fix-check-sandbox | Fix check sandbox | The fix check runs in an ephemeral sandbox with no network and resource limits, and the runbooks cover it | shipped | [#13](https://github.com/ravintio/ravintio-software-factory/pull/13) |
| 14 | 0000012-worker-runtime-and-operator-cli | Worker runtime and operator CLI | A worker process wires the real adapters and runs steps through the gate, probes the check sandbox at start, and caps check memory, and an operator CLI sends controls, replays, prunes, and shows status | active | - |
| 15 | 0000013-runbooks | Runbooks | Runbooks cover pause, recovery, replay, credential revocation, retention, false positives, and the operator directory file, alert rules name the signals to watch, suppressed security events and transient model failures included, and a final check walks the definition of done | planned | - |
| 16 | 0000014-recovery-and-defect-classes | Recovery and defect classes | A human moves a finding out of Blocked, triage reruns on a policy change, and discovery adds accessibility and layout checks | planned | - |

## Change log

One line per change to the table after the first commit: `{ISO-8601 time}: {change} ({reason})`.

- 2026-12-21T08:15:13Z: roadmap written from the north star.
- 2026-12-21T08:15:53Z: 0000001-walking-skeleton set to active (first planned row).
- 2026-12-21T08:51:30Z: 0000001-walking-skeleton set to shipped (PR 1 squashed into main).
- 2026-12-21T08:51:41Z: 0000002-durable-workflow-store set to active (first planned row).
- 2026-12-21T09:18:47Z: 0000002-durable-workflow-store set to shipped (PR 2 squashed into main).
- 2026-12-21T09:18:59Z: 0000003-coverage-catalogue set to active (first planned row).
- 2026-12-21T09:54:08Z: 0000003-coverage-catalogue set to shipped (PR 3 squashed into main).
- 2026-12-21T09:54:15Z: 0000004-browser-evidence-capture set to active (first planned row).
- 2026-12-21T10:38:55Z: 0000004-browser-evidence-capture set to shipped (PR 4 squashed into main).
- 2026-12-21T10:39:04Z: 0000005-triage-and-deduplication set to active (first planned row).
- 2026-12-21T11:22:36Z: 0000005-triage-and-deduplication set to shipped (PR 5 squashed into main).
- 2026-12-21T11:22:53Z: 0000006-model-gateway set to active (first planned row).
- 2026-12-21T11:55:18Z: 0000006-model-gateway set to shipped (PR 6 squashed into main).
- 2026-12-21T11:55:27Z: 0000007-fixer-pull-request set to active (first planned row).
- 2026-12-21T12:27:49Z: 0000009-hardening-and-runbooks gains a sandbox for the fix check (security report S-001 of feature 7).
- 2026-12-25T09:09:47Z: 0000009-hardening-and-runbooks gains a gitleaks secret scan in local checks and CI (the human asked for it after push protection blocked feature 7).
- 2026-12-25T10:31:26Z: 0000007-fixer-pull-request set to shipped (PR 7 squashed into main).
- 2026-12-25T10:31:33Z: 0000008-operations-and-observability set to active (first planned row).
- 2026-12-25T11:00:03Z: 0000009-hardening-and-runbooks gains checkpoint retention, URL redaction, and an operator identity (security report S-001, S-006, and S-008 of feature 8).
- 2026-12-25T11:09:02Z: 0000008-operations-and-observability set to shipped (PR 8 squashed into main).
- 2026-12-25T11:09:07Z: 0000009-hardening-and-runbooks set to active (first planned row).
- 2026-12-25T11:12:59Z: 0000009-hardening-and-runbooks split into rows 9, 10, and 11 (row 9 held about 17 points against a budget of 8).
- 2026-12-25T11:15:07Z: runbooks move from row 9 to the new row 13, after the new row 12 adds a worker runtime and an operator CLI. No process wires the real adapters yet, so a runbook has no command to name.
- 2026-12-25T11:15:07Z: row 9 gains a durable store for security events. Denied actions reach only an in-memory sink today (brief 10).
- 2026-12-25T11:24:06Z: rows 10, 13, and 14 take six items that earlier docs deferred to row 9. Row 10 takes ESLint and denial rate limits. Row 13 takes alert rules. Row 14 takes the rest.
- 2026-12-25T11:32:53Z: row 10 gains a retention rule for security events and a pinned Go version in CI (security report S-001 and S-005 of feature 9).
- 2026-12-25T11:45:34Z: 0000009-hardening-and-runbooks set to shipped (PR 9 squashed into main).
- 2026-12-25T11:45:41Z: 0000010-operator-identity-and-cost-limits set to active (first planned row).
- 2026-12-25T11:47:45Z: row 10 keeps the operator directory and the cost limit, which fill its 8 points. The new row 11 takes the denial rate limit, event retention, the Go pin, and the mutation campaign.
- 2026-12-25T11:47:45Z: the new row 12 takes ESLint and the resilience tests. Rows 11 to 14 become rows 13 to 16.
- 2026-12-25T12:06:32Z: row 15 runbooks gain the owner and mode of the operator directory file (feature 10 security report S-002).
- 2026-12-25T12:18:30Z: 0000010-operator-identity-and-cost-limits set to shipped (PR 10 squashed into main).
- 2026-12-25T12:18:37Z: 0000015-denial-limits-and-ci-pins set to active (first planned row).
- 2026-12-25T12:38:40Z: row 15 alert rules cover `ravintio.security.suppressed_events` (feature 11 security report S-001).
- 2026-12-25T12:54:02Z: 0000015-denial-limits-and-ci-pins set to shipped (PR 11 squashed into main).
- 2026-12-25T12:54:30Z: 0000016-lint-and-resilience-tests set to active (first planned row).
- 2026-12-25T13:26:32Z: row 15 alert rules also cover repeated transient model failures (feature 12 ADR-0036, risk R-056).
- 2026-12-25T13:35:51Z: 0000016-lint-and-resilience-tests set to shipped (PR 12 squashed into main).
- 2026-12-25T13:35:59Z: 0000011-fix-check-sandbox set to active (first planned row).
- 2026-12-25T13:36:13Z: row 12 outcome names oxlint, because ADR-0035 chose oxlint over ESLint.
- 2026-12-25T14:20:33Z: 0000011-fix-check-sandbox set to shipped (PR 13 squashed into main).
- 2026-12-25T14:20:47Z: row 14 outcome adds the sandbox probe at worker start and a check memory cap, which row 13 deferred (S-004).
- 2026-12-25T14:20:51Z: 0000012-worker-runtime-and-operator-cli set to active (first planned row).
