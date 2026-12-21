---
title: "ADR 0019: Model output must meet a versioned prompt contract checked by domain code"
summary: "Each prompt declares a JSON schema subset, a refusal field, an optional confidence cap, roles, and limits. Domain code checks them with no schema library."
status: "proposed"
component: "domain"
version: "0.6.0"
---
# ADR-0019 - Model output must meet a versioned prompt contract checked by domain code

**Feature:** 0000006-model-gateway
**Component:** domain
**Decided by:** agent
**Date:** 2026-12-21T11:29:38Z

## Context

Brief section 9 asks for structured output with runtime checks, versioned prompts, an explicit refusal path, and rejection of malformed, incomplete, or overconfident output. The north star treats every model output as an untrusted proposal. ADR-0009 checks the catalogue with domain code and no schema library. Mutation testing applies to policy logic.

## Decision

- A prompt definition holds an id, a version, trusted instructions, allowed roles, an output schema, a refusal field, an optional confidence cap, and limits.
- The output schema is a small subset: one flat object of string, number, integer, boolean, and string-array fields. It refuses extra fields.
- `checkOutput` parses the whole text as one JSON object. It never strips code fences or searches the text for JSON.
- `checkOutputPolicy` names each outcome: `accepted`, `refused`, or `rejected` with `malformed`, `incomplete`, or `overconfident`.
- `guardModelRequest` refuses a role outside the prompt's role list, redacts the untrusted text, and refuses text over the limit. It never truncates.
- Every rule is pure domain code under the domain mutation threshold of 90.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A JSON Schema library | Full schema language | A new runtime dependency in the domain. Its own rules leave the mutation run | ADR-0009 keeps the domain free of libraries |
| Provider structured outputs only | The provider enforces the shape | Ties the contract to one provider. Output still needs a check | The gateway must stay provider-neutral |
| Truncate long input | Calls always proceed | Silent loss of evidence | The brief asks for bounded, reproducible input |

## Consequences

**Positive:**
- A later prompt adds a definition and no new parser.

**Negative:**
- A prompt that needs nested objects needs a new ADR that widens the subset.
