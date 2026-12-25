# Security Report - Operator identity and cost limits

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000010-operator-identity-and-cost-limits
**Version:** 0.10.0

> It is advisory. The review makes no code changes.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** domain, application, test-support, adapters
**Review Scope:** code review, dependency audit, and threat model

No critical or high finding is open. The run closes feature 9 finding S-007 in part. A role claim alone no longer grants a human-only action.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | authentication | application | `controlWorker`, `replayCheckpoint`, and `pruneCheckpoints` trust the caller's `actorId`. A caller that knows a listed id can act as that operator | Row 14 binds the id to the operator's CLI session | open |
| S-002 | low | authorisation | adapters | `loadOperatorDirectory` reads the path it gets, with no check on file owner or mode. A writable file lets any local user add an id | Row 15 runbooks set the file mode to 0644 and its owner to the operator | open |
| S-003 | low | injection | domain | `parseOperatorDirectory` takes ids only through `^[a-z0-9][a-z0-9._-]{0,63}$`, and caps the list at 1000 | None | mitigated |
| S-004 | low | injection | adapters | `spentSince` passes `since` as a `$1` parameter and sums a `numeric` column in SQL | None | mitigated |
| S-005 | low | resource | application | Calls in flight at once can each pass the spend check. Each prompt caps its output tokens, which bounds each overshoot | None | mitigated |
| S-006 | low | data-exposure | adapters | An invalid directory file fails with problem details that name indexes, not file contents | None | mitigated |
| S-007 | low | dependency | all | `pnpm audit` found no known vulnerability. The run adds no package | None | mitigated |

## Risk register cross-check

| Risk | Status in code |
|------|----------------|
| R-038 a caller claims the human role | mitigated by the directory check after the role check |
| R-039 a caller claims a listed id | open, as S-001 |
| R-040 the system writes the directory | mitigated. No component writes the file, and the REQ-035 test checks its bytes and time |
| R-041 a malformed file leaves no operator | mitigated. The load fails with each problem |
| R-042 concurrent calls overshoot the limit | mitigated by S-005 |
| R-043 the spend sum drifts | mitigated. Both stores round to 6 places, and PostgreSQL sums `numeric` |
| R-044 one window for all calls | open, as an assumption |

## Top actions before production

1. Bind the operator id to an authenticated session (row 14).
2. Set the directory file's owner and mode in the runbooks (row 15).
