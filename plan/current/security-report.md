# Security Report - Triage and deduplication

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000005-triage-and-deduplication
**Version:** 0.5.0

> It is advisory. The review makes no code changes.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** domain, application, test-support, adapters
**Review Scope:** code review, dependency audit, and threat model

No critical or high finding is open.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | low | injection | adapters | `postgres-triage-store.ts` and `postgres-finding-signal-store.ts` pass every value as a query parameter. The one template literal, at `postgres-triage-store.ts:73`, builds an error message and no SQL | None | mitigated |
| S-002 | low | auth | application | `triage.ts` fixes the `triage` role in code. The command has no role field, and the domain table refuses any other move | None | mitigated |
| S-003 | low | data-exposure | application | `discovery.ts:73` builds signals from the stored observation, which redaction has already cleaned (ADR-0014). Finding signals and decisions hold no unredacted text | None | mitigated |
| S-004 | low | config | application | Two triage workers that claim one Candidate at the same moment can each record a decision. The finding store refuses the second claim on its version, but a replayed idempotency key returns the first outcome | Guard triage with a work lease when roadmap row 8 adds the scheduled loop. `src/application/docs/tech-debt.md` records it | accepted |
| S-005 | informational | config | adapters | `register` locks on `hashtextextended(key, 0)`. Two keys with the same hash wait for each other. This costs time and never corrupts data | None | accepted |
| S-006 | low | data-exposure | domain | A page can raise at most 20 signals per observation, and each message keeps the evidence bound of 2,048 characters. A noisy page cannot flood the finding store | None | mitigated |

## Dependency Audit

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| All locked packages | unchanged from 0.4.0 | none, `pnpm audit` reports 0 | none | none |

The feature adds no dependency. Application uses the `node:crypto` built-in for SHA-256.

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| R-003 two workers both claim primary | Concurrent `register` calls | adapters | medium | high | One transaction with an advisory lock and `ON CONFLICT DO NOTHING`. The contract runs 10 registers at once and sees one primary | none |
| R-004 a worker acts outside its role | A crafted command | application | low | high | The role is a constant in `triage.ts`. The domain refuses other moves | none |
| R-006 a signal carries a secret | Page text with a token or email | domain, application | low | high | Signals read only redacted observations | none |
| R-001 and R-002 wrong merges or splits | Page text that varies per run | domain | medium | medium | Normalisation rules with tests, and a versioned key | A later key version can refine the rules |
| R-005 noisy page | Many console errors | domain | medium | medium | The cap of 20 and the resource-load filter | none |
| A hostile page steers triage | Page text that reads as an instruction | domain | low | medium | Triage is a fixed rule set with no model call | none until roadmap row 6 adds a model |

## Recommendations

1. Guard triage with a per-finding work lease when roadmap row 8 runs triage on a schedule (S-004).
2. Keep model output out of triage decisions until the model gateway of roadmap row 6 validates it.
