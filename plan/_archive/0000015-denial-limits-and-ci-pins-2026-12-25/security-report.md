# Security Report - Denial limits and CI pins

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000015-denial-limits-and-ci-pins
**Version:** 0.11.0

> It is advisory. The review makes no code changes.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** application, test-support, adapters, quality-gates, and CI
**Review Scope:** code review, dependency audit, and threat model

No critical or high finding is open. The run closes feature 9 findings S-001 and S-005.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | audit | application | Events over the limit keep only a count. A flood can hide a later real event from the same subject for up to 60 minutes | Row 15 adds an alert on `ravintio.security.suppressed_events` | open |
| S-002 | low | resource | application | Concurrent events for one subject each pass the count, so a subject can pass 100 by the events in flight | None. A single journey raises its blocked requests in sequence | mitigated |
| S-003 | low | authorisation | application | `pruneSecurityEvents` trusts the caller's `actorId`, as the other human-only actions do | Row 14 binds the id to the operator's session | open |
| S-004 | low | injection | adapters | `countSince` and `pruneBefore` pass the subject and the cutoff as `$1` and `$2` parameters | None | mitigated |
| S-005 | low | supply-chain | CI | CI downloads the gitleaks archive and checks its SHA-256 against a value from the release checksums file. A changed archive fails the step | None | mitigated |
| S-006 | low | supply-chain | CI | `mutation.yml` holds `contents: read`, checks out with `persist-credentials: false`, and pins each action by SHA | None | mitigated |
| S-007 | low | data-exposure | application | The subject holds an actor id or a catalogue entry id. A blocked request URL passes through redaction before the store | None | mitigated |
| S-008 | low | dependency | all | `pnpm audit` found no known vulnerability. The run adds no package | None | mitigated |

## Risk register cross-check

| Risk | Status in code |
|------|----------------|
| R-045 a hostile page fills the table | mitigated. The verification stored 100 of 150 flood events |
| R-046 a flood hides an attack | open, as S-001 |
| R-047 an operator prunes a recent incident | mitigated by the 90-day floor and the operator check |
| R-048 concurrent events pass the count | mitigated, as S-002 |
| R-049 the kind check replacement fails | mitigated. The migration ran on a stored row |
| R-050 a replaced gitleaks archive | mitigated, as S-005 |
| R-051 the weekly campaign fails unseen | open. GitHub tells the person who last changed the schedule |
| R-052 the gitleaks pin falls behind | open, as assumption A-009 |

## Top actions before production

1. Alert on suppressed security events (row 15).
2. Bind the operator id to an authenticated session (row 14).
