# Security Report - browser-evidence-capture

**Feature:** 0000004-browser-evidence-capture
**Version:** 0.4.0

> It is advisory. The review makes no code changes beyond the mitigations listed.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** domain, application, adapters, test-support, and browser
**Review Scope:** code review, dependency audit, and a Chromium run on fixture pages

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | high | data exposure | application | Tokens, cookies, or emails in browser evidence could reach storage | `recordObservation` in `src/application/src/observations.ts` redacts every text and URL before `boundEvidence` and before any store call. The rules in `src/domain/src/redaction.ts` cover headers, user info, query and fragment pairs, bearer values, JWTs, and emails | mitigated |
| S-002 | high | access control | browser | A page could load a script or open a socket on a host outside the entry | `src/browser/src/playwright-journey-runner.ts` routes every HTTP request and every WebSocket through `isHostAllowed` before any fulfil, continue, or connect. `runDiscovery` records a `blocked-request` security event for each one | mitigated |
| S-003 | high | path traversal | adapters | A crafted digest could read a file outside the evidence folder | `FileEvidenceStore.get` in `src/adapters/src/file-evidence-store.ts` accepts only 64 lowercase hex characters before it joins a path. `put` names the file by the computed digest | mitigated |
| S-004 | medium | injection | adapters | Observation fields reach SQL in `src/adapters/src/postgres-observation-store.ts` | Every value passes as a `$n` parameter. The column list is a constant | mitigated |
| S-005 | medium | isolation | browser | State could carry over between journeys | Each run launches a new browser and context with service workers blocked and downloads off, then closes both in `finally` | mitigated |
| S-006 | low | integrity | adapters | A crash during `put` can leave a partial file under a digest name. A later `put` keeps it | Write to a temporary name and rename. Roadmap row 8 holds evidence retention and can add this | open |
| S-007 | low | availability | browser | A page can log many events before the bounds cut them | The runner holds events until the run ends. `boundEvidence` cuts them before storage. Roadmap row 8 can cap them during the run | open |
| S-008 | low | data exposure | domain | A secret in a form the rules do not know, such as an opaque token in plain text, stays in the evidence | The rules cover the named forms. Roadmap row 6 adds model-side redaction before any model call | open |

`pnpm audit` reports 0 known vulnerabilities. The run added `playwright` 1.66.1 and `playwright-core` 1.66.1, both exact pins in the lockfile.

## Risk register cross-check

| Risk | Status |
|------|--------|
| R-001 a secret escapes redaction | Mitigated in code for the named forms. S-008 keeps the rest open |
| R-002 a page reaches another host | Mitigated in code by the HTTP and WebSocket routes |
| R-003 a crafted digest | Mitigated in code by the digest pattern |
| R-004 evidence fills the disk | Bounds cap each observation. Retention stays open for row 8 |
| R-005 local Chromium differs from CI | CI installs the matching build and runs the same tests |
| R-006 a hung page holds a worker | Mitigated by the navigation timeout, capped at 120,000 ms |
| R-007 staging sites serve HTTPS | Holds for the fixtures. A later catalogue field can name the scheme |

## Top actions before production

1. Add evidence retention and an atomic write in `FileEvidenceStore` (row 8).
2. Redact again at the model gateway before any model sees evidence (row 6).
