# Security Report - durable-workflow-store

**Feature:** 0000002-durable-workflow-store
**Version:** 0.2.0

> It is advisory. The review makes no code changes beyond the mitigations listed.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** domain, application, adapters, test-support, and workspace CI
**Review Scope:** code review, dependency audit, CI review

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | high | injection | adapters | Finding, event, and lease fields reach SQL in `src/adapters/src/postgres-finding-store.ts` and `src/adapters/src/postgres-lease-store.ts` | Pass every value as a `$n` parameter. The code joins no input into SQL text | mitigated |
| S-002 | medium | integrity | adapters | Two workers could write one finding at once | `commit` guards the update on the expected version in one transaction. The 10-way race test proves one winner | mitigated |
| S-003 | medium | config | workspace | `.github/workflows/ci.yml` pulls a database image | Pin `postgres:19` by digest | mitigated |
| S-004 | low | auth | application | A lease token comes from `IdGenerator`. A predictable token lets another caller release the lease | Use a random token generator in the worker runtime, roadmap row 8 | open |
| S-005 | low | data-exposure | domain | S-003 of row 1 stays open. Reason, evidence, and holder strings have no length limit | Add size limits when evidence capture lands in row 4 | open |
| S-006 | informational | credential | workspace | The CI database uses trust auth on a job-local service. No password exists in the repo or the logs | none | mitigated |

No path traversal exists. `migrate` reads only the `migrations/` folder next to its own module. It builds no path from input. `pnpm audit` reports 0 known vulnerabilities, with `pg` 8.23.1 added.

## Risk register cross-check

| Risk | Status |
|------|--------|
| R-001 CI passes with no database test | Mitigated. The guard test fails with `REQUIRE_DATABASE=1` and no database |
| R-002 two commits of one version both succeed | Mitigated. The version guard holds under the 10-way race test |
| R-003 SQL injection | Mitigated. Every query uses parameters (S-001) |
| R-004 two workers migrate at once | Mitigated. `migrate` takes a transaction advisory lock |
| R-005 SQL differs between PostgreSQL 16 and 19 | Open until the CI run on `postgres:19` passes in P4 |
| R-006 clock skew changes lease expiry | Open. Row 8 reviews clock sources |

## Top actions before production

1. Generate lease tokens from a random source (S-004).
2. Add input size limits (S-005).
