# Security Report - walking-skeleton

**Feature:** 0000001-walking-skeleton
**Version:** 0.1.0

> It is advisory. The review makes no code changes beyond the mitigations listed.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** domain, application, test-support, workspace CI
**Review Scope:** code review, dependency audit, CI review

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | dependency | workspace | `pnpm audit` found 6 moderate advisories in `qs` and `minimatch` under StrykerJS, dev only | Override both in `pnpm-workspace.yaml` (ADR-0005) | mitigated |
| S-002 | medium | config | workspace | `.github/workflows/ci.yml` used floating action tags | Pin each action to a release commit | mitigated |
| S-003 | low | data-exposure | domain | `src/domain/src/decide.ts` accepts reason and evidence strings of any length | Add size limits when evidence capture lands in row 4 | open |
| S-004 | low | auth | application | Actor id and role come from the caller, with no identity proof | Bind role to a workload identity when workers land in rows 4 to 7 | open |
| S-005 | informational | config | workspace | CI runs with `contents: read` and `persist-credentials: false` | none | mitigated |

No injection point exists. The code builds no query, template, shell command, or file path from input. No credential appears in the code, config, or logs. The demo prints JSON from `JSON.stringify` only.

## Dependency Audit

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| qs | 6.17.x by override | none after override | low | accept-risk until StrykerJS updates |
| minimatch | 11.0.x by override | none after override | low | accept-risk until StrykerJS updates |
| all others | as locked | none | none | none |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| A worker skips a stage | Request an unlisted target | domain | low | high | Frozen table, 100 mutation score | none |
| A worker acts outside its role | Request a listed target with another role | domain, application | medium | high | Role check and security event | Role comes from the caller (S-004) |
| Lost update | Two workers change one finding | application | medium | medium | Expected version in commit | Real store arrives in row 2 |
| Duplicate work on retry | Repeat a request | application | medium | low | Idempotency key replay | none |

## Recommendations

1. Bind roles to workload identities before any worker runs outside tests (S-004).
2. Add size limits on reason and evidence strings with evidence capture (S-003).
3. Remove the ADR-0005 overrides once StrykerJS ships the fixes.

## Risk register cross-check

| Risk | Status in code |
|------|----------------|
| R-001 StrykerJS on Vitest 5 | Closed. Both mutation runs pass |
| R-002 Type stripping through links | Closed. `pnpm demo` runs |
| R-003 Authority table gap | Mitigated. Tests cover every pair |
| R-004 CI time | Open until the first CI run. Local `pnpm check` takes about 21 seconds |
| R-005 Store contract drift | Open for row 2 |
