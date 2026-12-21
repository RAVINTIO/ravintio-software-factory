---
title: "Requirement: REQ-020 - model-call"
summary: "callModel guards the request, calls the provider port, checks the output, and records every call through the ModelCallStore port."
status: "active"
version: "0.6.0"
---
# Requirement: REQ-020 - model-call

**Feature:** 0000006-model-gateway
**Source:** US-019
**Priority:** must-have

## User Story

As a workflow owner, I call a model through one use case, so that every call gets a role check and an audit record.

## Functional Requirements

`src/application/src/ports.ts` adds these types. `Dependencies` gains `models: ModelProvider` and `modelCalls: ModelCallStore`.

```ts
export const MODEL_FAILURE_CATEGORIES = Object.freeze([
  "timeout", "rate-limited", "auth", "invalid-request", "provider-error", "network", "refusal", "truncated",
] as const);
export type ModelFailureCategory = (typeof MODEL_FAILURE_CATEGORIES)[number];

export type ModelRequest = {
  readonly modelId: string;
  readonly instructions: string;   // trusted, versioned prompt text: the system field
  readonly untrusted: string;      // redacted, bounded text: the one user message
  readonly maxOutputTokens: number;
  readonly timeoutMs: number;
};

export type ModelResponse =
  | { readonly kind: "completed"; readonly text: string; readonly inputTokens: number; readonly outputTokens: number }
  | { readonly kind: "failed"; readonly category: ModelFailureCategory; readonly detail: string };

export type ModelProvider = {
  readonly name: string;           // such as "claude"
  complete(request: ModelRequest): Promise<ModelResponse>;
};

export type ModelCallOutcome = "accepted" | "refused" | "rejected" | "failed" | "denied";

export type ModelCall = {
  readonly id: string;
  readonly promptId: string;
  readonly promptVersion: string;
  readonly provider: string;
  readonly modelId: string;
  readonly actorId: string;
  readonly role: Role;
  readonly correlationId: string;
  readonly startedAt: string;
  readonly latencyMs: number;        // 0 when no provider call ran
  readonly inputDigest: string;      // SHA-256 hex of the redacted text, "" when the guard denied
  readonly redactions: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly estimatedCostUsd: number;
  readonly outcome: ModelCallOutcome;
  readonly reason: string | null;    // the rejection or denial reason, such as "overconfident"
  readonly failureCategory: ModelFailureCategory | null;
  readonly output: OutputValue | null; // only for "accepted"
};

export type ModelCallStore = {
  record(call: ModelCall): Promise<void>;            // rejects a second call with the same id
  get(id: string): Promise<ModelCall | undefined>;
  forCorrelation(correlationId: string): Promise<readonly ModelCall[]>; // startedAt ascending, ties by id
};
```

`SecurityEvent` gains `{ kind: "denied-model-call"; occurredAt; actorId; role; promptId; correlationId }`.

`src/application/src/model-call.ts` exports, through the application index:

```ts
export type ModelGatewayConfig = { readonly modelId: string; readonly pricing: ModelPricing };

export type CallModelCommand = {
  readonly prompt: PromptDefinition;
  readonly untrusted: string;
  readonly actorId: string;
  readonly role: Role;
  readonly correlationId: string;
  readonly config: ModelGatewayConfig;
};

export type CallModelOutcome =
  | { readonly kind: "accepted"; readonly output: OutputValue; readonly call: ModelCall }
  | { readonly kind: "refused" | "rejected" | "failed" | "denied"; readonly call: ModelCall }
  | { readonly kind: "invalid-command"; readonly detail: string };

export async function callModel(deps: Dependencies, command: CallModelCommand): Promise<CallModelOutcome>;
```

- Flow:
  1. A blank `actorId`, `correlationId`, or `config.modelId`, or any `checkPromptDefinition` problem, gives `invalid-command` and records nothing.
  2. Run `guardModelRequest`. On `denied`, record a `denied-model-call` security event and a call with outcome `denied`, then return.
  3. On `rejected`, record a call with outcome `rejected` and reason `input-too-large`. No provider call runs.
  4. Read `startedAt` from the clock, call `deps.models.complete`, then read the clock again. Latency is the difference in milliseconds.
  5. A `failed` response records outcome `failed` with its category and zero tokens.
  6. Otherwise run `checkOutputPolicy` on the text. Record the outcome, the reason, the tokens, and `estimateCost`.
- The call id comes from `deps.ids.next()`. `inputDigest` uses `node:crypto` SHA-256 on the redacted text.
- `src/test-support` adds `ScriptedModelProvider` (a queue of responses, keeping each request in `requests`), `InMemoryModelCallStore`, and `modelCallStoreContract(name, makeStore)` with `makeStore` as `async () => ({ store })`. `fakeDependencies` gains `models` and `modelCalls`. With an empty queue, `ScriptedModelProvider` returns `failed` with `provider-error`.
- `src/adapters` adds `PostgresModelCallStore` and `migrations/0006-model-calls.sql`:
  - `model_calls (id text primary key, prompt_id, prompt_version, provider, model_id, actor_id, role, correlation_id text not null, started_at timestamptz not null, latency_ms integer not null, input_digest text not null, redactions integer not null, input_tokens integer not null, output_tokens integer not null, estimated_cost_usd numeric(14,6) not null, outcome text not null check (outcome in ('accepted','refused','rejected','failed','denied')), reason text, failure_category text, output jsonb)`.
  - `create index model_calls_correlation on model_calls (correlation_id, started_at)`.
  - The store reads `estimated_cost_usd` back as a JavaScript number.

## Acceptance Criteria
- [ ] AC-1: an accepted call keeps its record
  - Given a prompt for the `fixer` role and a scripted provider that returns a valid object with 1,234 input and 567 output tokens
  - When `callModel` runs with a bearer token in the untrusted text
  - Then the outcome is `accepted` with the output. The provider received the redacted text, and the record holds the prompt id, version, tokens, cost 0.016276, and a latency of 1000
- [ ] AC-2: each fault has its outcome
  - Given scripted responses: an overconfident object, a refusal, a `rate-limited` failure, and a role outside the prompt
  - When `callModel` runs for each
  - Then the outcomes are `rejected` with `overconfident`, `refused`, `failed` with `rate-limited`, and `denied` with one security event. The denied call reaches no provider
- [ ] AC-3: stores agree
  - Given the in-memory store and a migrated PostgreSQL schema
  - When the model call store contract runs against each
  - Then every case passes on both, including cost to 6 decimal places and calls in time order for one correlation id

## Dependencies
- REQ-018 and REQ-019.
