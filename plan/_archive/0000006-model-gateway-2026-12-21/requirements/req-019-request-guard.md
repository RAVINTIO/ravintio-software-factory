---
title: "Requirement: REQ-019 - request-guard"
summary: "A pure guard that checks the caller role, redacts untrusted text, and refuses text over the prompt limit, plus a cost estimate."
status: "active"
version: "0.6.0"
---
# Requirement: REQ-019 - request-guard

**Feature:** 0000006-model-gateway
**Source:** US-018
**Priority:** must-have

## User Story

As a security owner, I rely on a guard before each call, so that no secret or oversized input reaches a model.

## Functional Requirements

`src/domain/src/model-request.ts` exports these through the domain index. Every function is pure, never throws, and never mutates its input.

```ts
export type GuardResult =
  | { readonly kind: "ready"; readonly text: string; readonly redactions: number }
  | { readonly kind: "denied"; readonly reason: "role-not-allowed" }
  | { readonly kind: "rejected"; readonly reason: "input-too-large"; readonly length: number; readonly limit: number };

export function guardModelRequest(prompt: PromptDefinition, role: Role, untrusted: string): GuardResult;

export type TokenUsage = { readonly inputTokens: number; readonly outputTokens: number };
export type ModelPricing = { readonly inputPerMillionUsd: number; readonly outputPerMillionUsd: number };

export function estimateCost(usage: TokenUsage, pricing: ModelPricing): number;

export const PROMPT_LIMIT_RANGES = Object.freeze({
  maxInputChars: { min: 1, max: 200_000 },
  maxOutputTokens: { min: 1, max: 32_000 },
  timeoutMs: { min: 1_000, max: 300_000 },
});

export type PromptProblem = { readonly code: "blank-field" | "limit-out-of-range" | "bad-refusal-field" | "bad-confidence-field" | "no-roles"; readonly path: string };

export function checkPromptDefinition(prompt: PromptDefinition): readonly PromptProblem[];
```

- `guardModelRequest` rules, in this order:
  1. A role outside `prompt.roles` gives `denied`.
  2. It runs `redactText` on the untrusted text.
  3. Redacted text longer than `limits.maxInputChars` gives `rejected` with the length and the limit. It never truncates.
  4. Otherwise it gives `ready` with the redacted text and the redaction count.
- `estimateCost` multiplies each token count by its price, sums them, and divides by 1,000,000. It rounds to 6 decimal places with `Math.round`. A negative or non-integer token count counts as 0.
- `checkPromptDefinition` returns every problem, in field order:
  - `blank-field` for a blank `id`, `version`, or `instructions`.
  - `no-roles` for an empty `roles` list.
  - `limit-out-of-range` for a limit outside its range or not an integer, with path `limits.{name}`.
  - `bad-refusal-field` when the refusal field is not a required boolean property.
  - `bad-confidence-field` when the confidence field is not a `number` property, or `max` is outside 0 to 1.

## Acceptance Criteria
- [ ] AC-1: the guard redacts and bounds
  - Given a prompt for the `fixer` role with `maxInputChars` 40
  - When the guard reads `token Bearer abc.def` for `fixer`, then 41 plain characters for `fixer`, then any text for `triage`
  - Then the first is `ready` with the bearer value redacted and a count of 1. The second is `rejected` with `input-too-large`, and the third is `denied`
- [ ] AC-2: cost follows the prices
  - Given 1,234 input and 567 output tokens at 4 and 20 dollars per million
  - When `estimateCost` runs
  - Then the result is 0.016276
- [ ] AC-3: a bad prompt names each problem
  - Given a prompt with a blank version, no roles, `timeoutMs` 500, and a refusal field that is a string
  - When `checkPromptDefinition` runs
  - Then it returns `blank-field` at `version`, `no-roles` at `roles`, `limit-out-of-range` at `limits.timeoutMs`, and `bad-refusal-field` at `refusalField`

## Dependencies
- REQ-018 for the prompt definition types.
