# Design - 0000006-model-gateway

## Feature
- Problem: later workers need model proposals, but nothing checks the caller, the input, or the output of a model call, and nothing records the call.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000005-triage-and-deduplication-2026-12-21/` exists)
- Feature ID: 0000006-model-gateway
- Version: 0.6.0 (minor bump from 0.5.0)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-017: As a workflow owner, I rely on a pure output check, so that bad or overconfident output never counts as a proposal
  - US-018: As a security owner, I rely on a guard before each call, so that no secret or oversized input reaches a model
  - US-019: As a workflow owner, I call a model through one use case, so that every call gets a role check and an audit record
  - US-020: As an operator, I configure a Claude adapter behind the provider port, so that the gateway can use Claude and later another provider
- Acceptance criteria confirmed: 6 (see `plan/current/feature-brief.md`)
- Constraints: model output is a proposal only. No gateway code moves a finding. Repository artifacts hold no model identifier.
- Integrations: PostgreSQL, and the Claude API through `@anthropic-ai/sdk`

## Architecture Layer
- Latency target: gateway overhead under 20 ms per call with fakes
- Availability target: deferred to row 8, recorded in scope
- Scalability target: one call per use-case run. Each prompt sets its own input and output limits
- Security: each prompt lists the roles that may call it. Application refuses any other role and records a `denied-model-call` security event. Untrusted text goes only in the user turn. Data class: internal.
- Data privacy: `redactText` runs on the untrusted text before the provider call. The store keeps a digest of the sent text, never the text
- Observability: each call record holds latency, tokens, estimated cost, provider, model id, prompt id and version, outcome, and failure category
- Cost boundary: each prompt caps output tokens. The record holds a cost estimate from configured prices

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, `pg` 8.23.1, `@anthropic-ai/sdk` 1.23.0, PostgreSQL 19 in CI. Build target: local.
- Components:
  - `domain`: adds `checkOutput`, `checkOutputPolicy`, `guardModelRequest`, `estimateCost`, and the prompt and schema types.
  - `application`: adds the `ModelProvider` and `ModelCallStore` ports, `Dependencies.models` and `Dependencies.modelCalls`, the `denied-model-call` security event, and `callModel`.
  - `test-support`: adds `ScriptedModelProvider`, `InMemoryModelCallStore`, and `modelCallStoreContract`.
  - `adapters`: adds `PostgresModelCallStore` and migration 0006.
  - `model-gateway` (new): `ClaudeModelProvider` implements `ModelProvider` with the official SDK.
- Data ownership: `application` owns model call records (ADR-0004). Adapters store them through the port.
- Deployment: none
- API versioning: not applicable
- Dependency order: domain, application, test-support, adapters, model-gateway.

### Prompt definition

| Field | Meaning |
|-------|---------|
| `id`, `version` | Versioned prompt identity, such as `fix-plan` and `1` |
| `instructions` | Trusted, versioned system text |
| `roles` | Roles that may call the prompt |
| `output` | The output schema |
| `refusalField` | A required boolean field. True means the model declines |
| `confidence` | Optional `{ field, max }`. A value above `max` is overconfident |
| `limits` | `maxInputChars` from 1 to 200,000, `maxOutputTokens` from 1 to 32,000, `timeoutMs` from 1,000 to 300,000 |

### Output schema subset

- The root is an object with `properties`, `required`, and no other keys allowed.
- A field is `string` (optional `maxLength`, `enum`), `number` or `integer` (optional `minimum`, `maximum`), `boolean`, or `string-array` (optional `maxItems`, `maxLength`).
- `checkOutput(schema, text)` parses the text as JSON. It returns `valid` with a frozen value, or `invalid` with every error.
- Error codes: `not-json`, `not-object`, `missing-field`, `extra-field`, `wrong-type`, `too-long`, `not-in-enum`, `below-minimum`, `above-maximum`, `too-many-items`. Each error has a path such as `summary` or `files[2]`.

### Output policy

1. A `missing-field` error alone gives `rejected` with `incomplete`. Any other schema error gives `rejected` with `malformed`.
2. A true refusal field gives `refused`. The policy skips the confidence check then.
3. A confidence value above the cap gives `rejected` with `overconfident`.
4. Otherwise the outcome is `accepted`.

### Request guard

1. A role outside `roles` gives `denied` with `role-not-allowed`.
2. The guard runs `redactText` on the untrusted text first.
3. Redacted text longer than `maxInputChars` gives `rejected` with `input-too-large`. The guard never truncates.
4. Otherwise the guard returns the redacted text and its redaction count.

### Cost estimate

`estimateCost(usage, pricing)` returns US dollars. Each token count times its price per million, summed, then divided by 1,000,000. It rounds to 6 decimal places. Prices come from gateway configuration.

### Call flow

1. Check the command. A blank actor or correlation id gives `invalid-command`.
2. Run the guard. A denial records a security event and a call record with outcome `denied`, then returns.
3. A guard rejection records a call with outcome `rejected` and no provider call.
4. Call `ModelProvider.complete` with the model id, instructions, redacted text, output limit, and timeout. Measure latency with the clock.
5. A provider failure records outcome `failed` with its category.
6. Otherwise run the output check and the policy. Record the outcome with tokens and cost.
7. Return the outcome. Only `accepted` carries the output value.

### Provider port

- `complete(request)` returns `completed` with `text`, `inputTokens`, and `outputTokens`, or `failed` with a category and a detail.
- Failure categories: `timeout`, `rate-limited`, `auth`, `invalid-request`, `provider-error`, `network`, `refusal`, `truncated`.
- The Claude adapter maps `stop_reason` `refusal` to `refusal` and `max_tokens` to `truncated`. It maps the SDK error classes to the other categories. It sends instructions in `system` and the redacted text as the one user message.

## Component Paths
- src/domain/
- src/application/
- src/test-support/
- src/adapters/
- src/model-gateway/
- package.json
- pnpm-lock.yaml
- product.yml
- README.md
- docs/
- plan/

## Scope
- In:
  - The output check, the policy, the guard, and the cost estimate.
  - `callModel`, both ports, the fakes, and the contract suite.
  - The PostgreSQL store, migration 0006, and the Claude adapter.
- Out: workers that use the gateway, model-assisted triage, and live provider calls in tests.
- Deferred:
  - A cost budget per run or per day, row 9.
  - Traces and metrics for model calls, row 8.

## Assumptions
- A fake Messages API server is a fair adapter test - impact if wrong: a live call fails on a field the fake omits.

## Risks
- A model output carries an instruction that a later worker obeys. Likelihood medium, impact high. Mitigation: the schema refuses extra fields, and only `accepted` output reaches a caller.
- A secret reaches the provider. Likelihood low, impact high. Mitigation: the guard redacts before the call, and the store keeps only a digest.

## Dependencies
- Upstream: rows 1 to 5
- Downstream: row 7 fixer calls `callModel`
- Approved dependencies: `@anthropic-ai/sdk` 1.23.0, in model-gateway only. Earlier approvals stay.

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-018 - output-contract | ravintio-implement | Pure rules suit the TDD loop |
| REQ-019 - request-guard | ravintio-implement | Pure rules suit the TDD loop |
| REQ-020 - model-call | ravintio-implement | Ports and contract tests suit the TDD loop |
| REQ-021 - claude-adapter | ravintio-implement | An adapter against a local server suits the TDD loop |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 21 Dec 2026 @ 11:28 AM UTC
