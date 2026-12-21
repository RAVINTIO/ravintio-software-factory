# Security Report - Model gateway

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000006-model-gateway
**Version:** 0.6.0

> It is advisory. The review makes no code changes.

## Summary

**Overall Risk Assessment:** low
**Components Reviewed:** domain, application, test-support, adapters, model-gateway
**Review Scope:** code review, dependency audit, and threat model

No critical or high finding is open.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | low | injection | adapters | `postgres-model-call-store.ts:60` and `:91` pass every value as a query parameter. The template literal at `:48` joins a fixed column list and no input | None | mitigated |
| S-002 | low | injection | application | Untrusted text goes only in the one user message, and the trusted prompt text goes in the system field (`model-call.ts`). The output check refuses any key outside the schema. The verification run saw an injected `note` field give `malformed` | None | mitigated |
| S-003 | low | credentials | model-gateway | The caller passes the key to `ClaudeModelProvider`. No file holds a key or a model id. A failure `detail` holds the class name and the status only, and a test sends the key in a 401 body to check it | None | mitigated |
| S-004 | low | credentials | model-gateway | With no `baseURL`, the SDK reads `ANTHROPIC_BASE_URL` from the worker environment. Whoever sets that variable can send the key to another host | Treat the worker environment as trusted config. Roadmap row 9 documents it in the runbook | accepted |
| S-005 | low | data-exposure | domain | `redactText` removes bearer tokens, keys, and emails by pattern before the call. A secret in an unknown format passes the guard | The store keeps a digest, never the text. Add patterns as roadmap row 9 hardens redaction | accepted |
| S-006 | low | auth | application | Each prompt lists its roles. A role outside the list gets `denied`, a `denied-model-call` event, and no provider call (`model-call.ts`) | None | mitigated |
| S-007 | informational | config | model-gateway | The client runs with `maxRetries: 0`, so a fault never doubles the cost. Each prompt caps output tokens and sets a timeout | None | mitigated |

## Dependency Audit

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| `@anthropic-ai/sdk` | 1.23.0, latest stable | none, `pnpm audit` reports 0 | none | none |
| Transitive: `standardwebhooks`, `json-schema-to-ts`, `@opentelemetry/api`, and 5 more | locked | none | none | none |

`src/model-gateway/package.json` pins the SDK exactly. Only model-gateway imports it.

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| R-008 model output steers a later worker | An instruction in page text that the model repeats | application, domain | medium | high | The schema refuses extra fields. Only `accepted` output reaches a caller. `callModel` moves no finding | Row 7 must treat accepted output as a proposal |
| R-009 a secret reaches the provider | A token in page text | domain | low | high | Redaction before the call. A digest in the record | S-005 |
| R-010 a worker calls a prompt outside its role | A crafted command | application | low | high | The prompt role list and a security event | none |
| R-011 a provider fault stalls a worker | A slow or failing API | model-gateway | medium | medium | A timeout per prompt and one category per fault | none |
| R-012 output tokens cost more than planned | A long reply | model-gateway | medium | medium | An output token cap per prompt and a cost in each record | A run budget waits for row 9 |

## Recommendations

1. Treat accepted output as a proposal in the fixer of roadmap row 7. A human reviews its pull request.
2. Document `ANTHROPIC_BASE_URL` and key handling in the runbook of roadmap row 9 (S-004).
