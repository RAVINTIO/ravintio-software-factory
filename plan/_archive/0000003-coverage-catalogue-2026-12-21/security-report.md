# Security Report - coverage-catalogue

**Feature:** 0000003-coverage-catalogue
**Version:** 0.3.0

> It is advisory. The review makes no code changes beyond the mitigations listed.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** domain, application, adapters, and test-support
**Review Scope:** code review, dependency audit

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | high | access control | domain | Discovery could visit a host outside the approved list | `isHostAllowed` in `src/domain/src/catalogue.ts` parses with `URL`, requires `https:`, refuses user info, and matches the exact hostname | mitigated |
| S-002 | high | credential | domain | A test account password could land in the catalogue | `accountRef` accepts only an `UPPER_SNAKE` secret reference name | mitigated |
| S-003 | medium | injection | adapters | Selection fields reach SQL in `src/adapters/src/postgres-coverage-selection-store.ts` | Every value passes as a `$n` parameter | mitigated |
| S-004 | low | path traversal | application | `src/application/src/catalogue-check.ts` reads the file path from its argument | The command runs on an operator's own machine and only reads the file. No change needed | mitigated |
| S-005 | low | data exposure | domain | Lease tokens and input sizes stay open from row 2 (S-004, S-005 there) | Row 4 and row 8 address them | open |

`pnpm audit` reports 0 known vulnerabilities. The run added no dependency.

## Risk register cross-check

| Risk | Status |
|------|--------|
| R-001 a production host in the catalogue | Mitigated in code by the exact host check and review dates. Owner review stays a process control |
| R-002 a credential in the catalogue | Mitigated by the `accountRef` pattern |
| R-003 a look-alike URL passes the host check | Mitigated. Tests cover user info, suffixes, query strings, and HTTP |
| R-004 the `latest` query grows | Mitigated by `DISTINCT ON` and the `coverage_selections_latest` index |
| R-005 two close runs pick one combination | Open as assumption A-001 |

## Top actions before production

1. Load the catalogue from a reviewed path only, in row 4.
2. Close the open items from row 2.
