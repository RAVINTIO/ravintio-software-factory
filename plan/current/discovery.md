---
title: "Discovery - 0000006-model-gateway"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000006-model-gateway

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000005-triage-and-deduplication-2026-12-21/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main beda11a after PR #5 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.5.0`. Next minor: `0.6.0`.
- Prior features: rows 1 to 5 shipped the state machine, PostgreSQL stores, leases, the coverage catalogue, redacted observations, and deterministic triage.
- Constraining ADRs: ADR-0003 component layout, ADR-0004 application owns workflow data, ADR-0009 checks input with domain code and no schema library, ADR-0014 redaction before storage.
- `ModelMetadata` already holds `modelId` and `promptVersion`, and transition commands accept it.
- Brief 7 asks for a provider-neutral gateway with an adapter for Claude and future providers.
- Brief 9 asks the gateway to record latency, token and cost estimates, model identity, and the failure category. It also asks for versioned prompts, runtime schema checks, and rejection of malformed, incomplete, or overconfident output.
- Brief 10 asks for redaction before model submission and a resource limit on model calls.
- The Claude API reference requires the official `@anthropic-ai/sdk` package for a TypeScript adapter. Its current stable release is 1.23.0.
- Repository artifacts must hold no model identifier. The adapter takes the model id from configuration.
- No API credential exists in this environment, so no test calls a live provider.
