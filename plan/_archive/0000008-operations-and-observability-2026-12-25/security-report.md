# Security Report - Operations and observability

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000008-operations-and-observability
**Version:** 0.8.0

> It is advisory. The review makes no code changes.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** domain, application, test-support, adapters, observability
**Review Scope:** code review, dependency audit, and threat model

No critical or high finding is open. The run adds no network surface and no credential. The largest gaps are S-006 and S-008, which row 9 can close.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | low | authorisation | application | `controlWorker` and `replayCheckpoint` in `workers.ts` deny every role but `human` and record a `denied-worker-control` event. The role comes from the caller, as for every use case. No identity check proves the caller is human | Row 9 runbooks name who may hold the human role in the worker process | accepted |
| S-002 | low | data-exposure | application | `telemetryAttributes` in `telemetry.ts` keeps 23 allowlisted keys, finite numbers, booleans, and strings of at most 128 id characters. Spaces and other free text drop. A test reads every recorded attribute | None | mitigated |
| S-003 | low | data-exposure | observability | `OpenTelemetryTelemetry.span` sets `error.type` to the class name and never calls `recordException`, so no message or stack leaves the process. The P3 run checked an error that held a key-like string | None | mitigated |
| S-004 | low | injection | adapters | `PostgresWorkerStore` passes every value as a `$n` parameter. The only interpolated text is the constant column list `CHECKPOINT_COLUMNS` | None | mitigated |
| S-005 | low | credential | application | `runWorkerStep` refuses a fix step whose `workspace.remoteUrl` holds a user name or password, before it stores a checkpoint | None | mitigated |
| S-006 | low | credential | application | A checkpoint stores the step command as `jsonb`. A discovery catalogue or a start URL with a token in its query string would land there unredacted. No current catalogue holds one | Row 9 adds a check on catalogue URLs or redacts the stored command | open |
| S-007 | low | integrity | adapters | `applyControl` writes the state and the event in one transaction, guarded by the version. A lost race writes nothing. The contract suite checks a stale version | None | mitigated |
| S-008 | low | resource | adapters | `worker_checkpoints` grows by one row for each step, with no retention rule | Row 9 adds a retention rule, as scope states | open |
| S-009 | low | dependency | observability | `@opentelemetry/api` 1.10.0 is pinned exactly. The SDK packages are dev dependencies only. `pnpm audit` found no known vulnerability. npm marks `@opentelemetry/sdk-trace-base` deprecated, so the run uses `@opentelemetry/sdk-trace` 3.2.0 | None | mitigated |

## Risk register cross-check

| Risk | Status in code |
|------|----------------|
| R-022 free text in telemetry | mitigated by S-002 and S-003 |
| R-023 a non-human role controls a worker | mitigated in code by S-001. The caller's role claim stays a trust point |
| R-024 a credential in a checkpoint | mitigated for repository URLs by S-005. S-006 stays open |
| R-025 a pause does not stop a running step | open by design. The interface contract states it |
| R-026 a replay repeats a side effect | mitigated by the use cases' idempotency keys and leases |
| R-027 a lost control | mitigated by S-007 |
| R-028 checkpoint growth | open, S-008 |
| R-029 in-memory exporters stand in for a real one | open, as an assumption |

## Top actions before production

1. Bind the human role to an authenticated operator identity in the worker process.
2. Redact or check URLs in stored step commands.
3. Add a checkpoint retention rule.
