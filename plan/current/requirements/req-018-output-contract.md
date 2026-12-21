---
title: "Requirement: REQ-018 - output-contract"
summary: "Pure prompt and output schema types, an output check that names every error with its path, and an output policy."
status: "active"
version: "0.6.0"
---
# Requirement: REQ-018 - output-contract

**Feature:** 0000006-model-gateway
**Source:** US-017
**Priority:** must-have

## User Story

As a workflow owner, I rely on a pure output check, so that bad or overconfident output never counts as a proposal.

## Functional Requirements

`src/domain/src/model-output.ts` exports these through the domain index. Every function is pure, never throws, and never mutates its input.

```ts
export type FieldSchema =
  | { readonly type: "string"; readonly maxLength?: number; readonly enum?: readonly string[] }
  | { readonly type: "number" | "integer"; readonly minimum?: number; readonly maximum?: number }
  | { readonly type: "boolean" }
  | { readonly type: "string-array"; readonly maxItems?: number; readonly maxLength?: number };

export type OutputSchema = {
  readonly properties: Readonly<Record<string, FieldSchema>>;
  readonly required: readonly string[];
};

export type PromptLimits = { readonly maxInputChars: number; readonly maxOutputTokens: number; readonly timeoutMs: number };

export type PromptDefinition = {
  readonly id: string;
  readonly version: string;
  readonly instructions: string;
  readonly roles: readonly Role[];
  readonly output: OutputSchema;
  readonly refusalField: string;          // a boolean field named in output.properties and output.required
  readonly confidence?: { readonly field: string; readonly max: number };
  readonly limits: PromptLimits;
};

export const OUTPUT_ERROR_CODES = Object.freeze([
  "not-json", "not-object", "missing-field", "extra-field", "wrong-type",
  "too-long", "not-in-enum", "below-minimum", "above-maximum", "too-many-items",
] as const);
export type OutputErrorCode = (typeof OUTPUT_ERROR_CODES)[number];
export type OutputError = { readonly code: OutputErrorCode; readonly path: string };
export type OutputValue = Readonly<Record<string, string | number | boolean | readonly string[]>>;

export type OutputCheck =
  | { readonly kind: "valid"; readonly value: OutputValue }
  | { readonly kind: "invalid"; readonly errors: readonly OutputError[] };

export function checkOutput(schema: OutputSchema, text: string): OutputCheck;

export type OutputRejection = "malformed" | "incomplete" | "overconfident";
export type OutputVerdict =
  | { readonly kind: "accepted"; readonly value: OutputValue }
  | { readonly kind: "refused" }
  | { readonly kind: "rejected"; readonly reason: OutputRejection; readonly errors: readonly OutputError[] };

export function checkOutputPolicy(prompt: PromptDefinition, text: string): OutputVerdict;
```

- `checkOutput` rules:
  - It runs `JSON.parse` on the whole text. A parse failure gives one `not-json` error at path `""`.
  - A value that is not a plain object, such as an array or `null`, gives one `not-object` error at path `""`.
  - Each name in `required` that the object lacks gives `missing-field` at that name.
  - Each key not in `properties` gives `extra-field` at that key.
  - `string`: a non-string gives `wrong-type`. Over `maxLength` characters gives `too-long`. A value outside `enum` gives `not-in-enum`.
  - `number`: a non-finite or non-number value gives `wrong-type`. `integer` also needs `Number.isInteger`. Below `minimum` gives `below-minimum`, above `maximum` gives `above-maximum`.
  - `boolean`: a non-boolean gives `wrong-type`.
  - `string-array`: a non-array gives `wrong-type`. Over `maxItems` gives `too-many-items`. Each non-string item gives `wrong-type` at `name[i]`, and an item over `maxLength` gives `too-long` at `name[i]`.
  - Errors come in this order: missing fields in `required` order, then the object keys in their text order.
  - A valid result holds a frozen copy of the object, with each array frozen.
- `checkOutputPolicy` rules:
  - An invalid check whose errors are all `missing-field` gives `rejected` with `incomplete`. Any other invalid check gives `rejected` with `malformed`.
  - A valid value whose refusal field is `true` gives `refused`.
  - A valid value whose confidence field is above `confidence.max` gives `rejected` with `overconfident` and no errors.
  - Otherwise it gives `accepted` with the value.

## Acceptance Criteria
- [ ] AC-1: bad output names each error
  - Given a schema with a required string `summary` of at most 10 characters, a required boolean `refused`, and an integer `files` from 0 to 5
  - When `checkOutput` reads `{"summary":"far too long a text","files":9,"extra":1}`
  - Then the errors are `missing-field` at `refused`, `too-long` at `summary`, `above-maximum` at `files`, and `extra-field` at `extra`
- [ ] AC-2: text that is not one object fails
  - Given the same schema
  - When `checkOutput` reads `not json`, then `[1]`, then a fenced code block holding a valid object
  - Then the first and third give `not-json`, and the second gives `not-object`
- [ ] AC-3: the policy names each outcome
  - Given a prompt with refusal field `refused` and a confidence cap of 0.9 on `confidence`
  - When `checkOutputPolicy` reads a valid object, a refused object, an object with confidence 0.95, and an object missing a field
  - Then the outcomes are `accepted`, `refused`, `rejected` with `overconfident`, and `rejected` with `incomplete`

## Dependencies
- None.
