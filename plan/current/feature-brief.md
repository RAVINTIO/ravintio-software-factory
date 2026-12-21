---
title: "Feature Brief - model-gateway"
summary: "A provider-neutral gateway sends redacted, bounded input to a model, checks the output against a versioned prompt contract, and records every call."
status: "approved"
version: "0.6.0"
---
# Feature Brief - model-gateway

**Feature ID:** 0000006-model-gateway

## Business Goal

Later workers, such as the fixer of row 7, will ask a model for proposals. A model is a fallible worker, not an authority. This row puts every model call behind one gateway. The gateway checks the caller's role, redacts and bounds the input, and accepts only output that meets a versioned contract. It records latency, tokens, estimated cost, model identity, and any failure category.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Output contract | As a workflow owner, I rely on a pure output check, so that malformed, incomplete, or overconfident output never counts as a proposal | must-have | 1 |
| Request guard | As a security owner, I rely on redaction, size limits, and a cost estimate before each call, so that no secret or oversized input reaches a model | must-have | 1 |
| Model call | As a workflow owner, I call a model through one use case, so that every call has a role check, an outcome, and an audit record | must-have | 1 |
| Claude adapter | As an operator, I configure a Claude adapter behind the provider port, so that the gateway can use Claude and later another provider | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| domain | component-pack | existing | Adds the output schema check, the output policy, the request guard, and the cost estimate |
| application | component-pack | existing | Adds the `ModelProvider` and `ModelCallStore` ports, and the `callModel` use case |
| test-support | component-pack | existing | Adds a scripted model provider, an in-memory call store, and a contract suite |
| adapters | component-pack | existing | Adds `PostgresModelCallStore` and migration 0006 |
| model-gateway | component-pack | new | Holds the Claude adapter for the `ModelProvider` port |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| model calls | application | adapters implements the port |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Database | PostgreSQL 19 in CI, 16 or later supported |
| Model SDK | `@anthropic-ai/sdk` 1.23.0, in model-gateway only |
| Testing | Vitest 5, StrykerJS 10 |
| Build target | local |

## Scope Boundaries

### In Scope
- A JSON output schema subset, checked by domain code with no schema library.
- An output policy: a required refusal field and an optional confidence cap.
- A request guard: role allowlist, redaction, an input size limit, and an output token limit.
- A cost estimate from token counts and configured prices.
- `callModel`, both ports, the fakes, a contract suite, the PostgreSQL store, and the Claude adapter.

### Out of Scope
- Any worker that uses the gateway. Row 7 adds the fixer.
- Model-assisted triage. Triage stays deterministic.
- Live provider calls in tests. No credential exists here.

### Deferred
- A cost budget per run or per day: row 9.
- Traces and metrics for model calls: row 8.
- A second provider adapter: no row yet.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Gateway overhead | under 20 ms per call with fakes | Unit test timing |
| Mutation score, domain | 90 or more | StrykerJS break threshold |
| Mutation score, application | 80 or more | StrykerJS break threshold |
| Input limit | refuse input over the prompt limit, never truncate it | Unit test |

## Scenario Paths

**Happy path:**

> A worker calls a prompt with redacted page text. The model returns a JSON object that meets the schema. The gateway returns it as an accepted proposal and records the call.

**First-run path:**

> The call store starts empty. The first call stores its record, and nothing needs a warm-up.

**Error / sad path:**

> The model returns text that is not JSON, misses a required field, adds a field, or claims confidence above the cap. The gateway rejects it with a named reason. A timeout or rate limit gives a failure category.

**Cross-session continuity:**

> Model calls live in PostgreSQL. A later run lists every call of a correlation id.

## Acceptance Criteria

- [ ] The output check rejects text that is not one JSON object. It also rejects a missing field, an extra field, and a bad value, each with its path.
- [ ] The policy rejects confidence above the prompt cap, and treats a true refusal field as a refusal.
- [ ] The guard refuses a role outside the prompt allowlist and input over the prompt limit, and redacts the input before any provider call.
- [ ] `callModel` records every call with its prompt id and version, provider, and model id. The record also holds tokens, estimated cost, latency, outcome, and failure category.
- [ ] The call store passes a shared contract in memory and in PostgreSQL.
- [ ] The Claude adapter maps the SDK response and each error class to the provider port, against a local HTTP server.
