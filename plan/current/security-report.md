# Security Report - Hardening

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000009-hardening-and-runbooks
**Version:** 0.9.0

> It is advisory. The review makes no code changes.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** domain, application, test-support, adapters, quality-gates, CI
**Review Scope:** code review, dependency audit, and threat model

No critical or high finding is open. The run closes feature 8 findings S-006 and S-008, and it adds no network surface. S-001 and S-005 below stay open for later rows.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | low | supply-chain | CI | `ci.yml` installs gitleaks with `go install ...@v8.30.1`. The Go checksum database checks the module, but the runner's Go toolchain version floats with the image | Row 10 pins the Go version in CI | open |
| S-002 | low | credential | quality-gates | `.gitleaks.toml` holds no allowlist, so a real secret in a test file still fails. The scan test plants a value from `randomBytes`, so the source holds no secret-like literal | None | mitigated |
| S-003 | low | credential | application | `runWorkerStep` runs `hasCredential` on the whole step command and refuses a match before any store call. The P3 run found no planted value in any table | None | mitigated |
| S-004 | low | injection | adapters | `PostgresSecurityEventStore` and `pruneCheckpoints` pass every value as a `$n` parameter. The prune runs one `DELETE` with a recursive CTE | None | mitigated |
| S-005 | low | resource | adapters | `security_events` grows with each event, with no retention rule. A flood of denials grows it fast | Row 10 adds denial rate limits. Row 13 runbooks set a retention rule | open |
| S-006 | low | data-exposure | application | `recordSecurityEvent` redacts a blocked request URL before any sink, as well as at the source | None | mitigated |
| S-007 | low | authorisation | application | `pruneCheckpoints` denies every role but `human`, as for worker controls. The role still comes from the caller | Row 10 binds the human role to a registered operator | open |
| S-008 | low | dependency | all | `pnpm audit` found no known vulnerability. The run adds no npm package | None | mitigated |

## Risk register cross-check

| Risk | Status in code |
|------|----------------|
| R-030 a secret reaches a commit | mitigated by the scan in `pnpm check` and CI |
| R-031 a path allowlist hides a secret | mitigated by S-002 |
| R-032 a checkpoint stores a token | mitigated by S-003 |
| R-033 a valid route gets refused | open by design, as ADR-0028 states |
| R-034 pruning breaks a replay link | mitigated. The P3 run kept a chain whole |
| R-035 denied actions vanish at a restart | mitigated by `PostgresSecurityEventStore` |
| R-036 a developer without gitleaks | open. The README names the install command |
| R-037 default rules miss a key kind | open, as an assumption |

## Top actions before production

1. Bind the human role to a registered operator identity (row 10).
2. Add a rate limit on repeated denials and a retention rule for security events.
3. Pin the Go toolchain version in CI.
