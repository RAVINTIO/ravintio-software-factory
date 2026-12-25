# Security Report - Lint and resilience tests

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000016-lint-and-resilience-tests
**Version:** 0.12.0

> It is advisory. The review makes no code changes.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** application, domain, test-support, quality-gates, and the root tool set-up
**Review Scope:** code review, dependency audit, and threat model

No critical or high finding is open. The run fixes one credential leak in free-text redaction.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | data-exposure | domain | `redactText` kept the secret value of a route that follows white space, such as a console message. Stored evidence and model input could hold it | Fixed in `redaction.ts`. `HOSTILE_INPUTS` holds the case | mitigated |
| S-002 | low | supply-chain | root | `oxlint` and `oxlint-tsgolint` ship native binaries. Both pin exact versions, and `pnpm-lock.yaml` holds their integrity hashes | None | mitigated |
| S-003 | low | integrity | application | Two triage runs on one interrupted finding at the same moment can each record a decision | Row 14 runs workers under the work lease | open |
| S-004 | low | audit | application | A crash after a Rejected, Duplicate, or Ready move leaves no triage decision row | Backlog entry 0000018 | open |
| S-005 | low | availability | domain | `hasCredential` flags a URL whose secret query value already reads `[REDACTED]`. A guard can refuse text that holds no secret | Backlog entry 0000018 | open |
| S-006 | low | credential | test-support | `HOSTILE_INPUTS` holds credential-shaped strings. Each uses `test-` values, and gitleaks finds no leak | None | mitigated |
| S-007 | low | injection | application | The security suite feeds four prompt-injection texts to each worker. Roles, model calls, and states match a plain-input run | None | mitigated |
| S-008 | low | dependency | all | `pnpm audit` found no known vulnerability | None | mitigated |

## Risk register cross-check

| Risk | Status in code |
|------|----------------|
| R-053 tsgolint falls behind TypeScript | open. Both pins are exact |
| R-054 a false positive on new code | mitigated. The REQ-040 test finds no disable comment |
| R-055 a fault fires in the wrong place | mitigated. Each case asserts the call count |
| R-056 repeated transient failures | open. Row 15 adds the alert |
| R-057 a hostile string trips gitleaks | mitigated, as S-006 |
| R-058 the suite asserts too little | mitigated. It found two real defects, and mutation runs on the code |
| R-059 a missing platform binary | mitigated. The lockfile lists every platform package |

## Top actions before production

1. Run workers under the work lease (row 14).
2. Bind the operator id to an authenticated session (row 14), from feature 11 S-003.
3. Alert on suppressed security events and transient failures (row 15).
