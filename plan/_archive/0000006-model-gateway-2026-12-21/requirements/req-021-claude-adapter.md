---
title: "Requirement: REQ-021 - claude-adapter"
summary: "ClaudeModelProvider in the new model-gateway component implements the ModelProvider port with the official SDK and maps each error to a failure category."
status: "active"
version: "0.6.0"
---
# Requirement: REQ-021 - claude-adapter

**Feature:** 0000006-model-gateway
**Source:** US-020
**Priority:** must-have

## User Story

As an operator, I configure a Claude adapter behind the provider port, so that the gateway can use Claude and later another provider.

## Functional Requirements

A new component `src/model-gateway` (package `@ravintio/model-gateway`) depends on `@ravintio/application` and `@anthropic-ai/sdk` 1.23.0, pinned exactly. It has `component.yml`, `docs/`, `package.json`, and `vitest.config.ts`, with no mutation run (as for adapters and browser).

```ts
export type ClaudeModelProviderOptions = {
  readonly apiKey: string;            // from the caller; never read from a file in this repository
  readonly baseURL?: string;          // tests point it at a local HTTP server
};

export class ClaudeModelProvider implements ModelProvider {
  readonly name = "claude";
  constructor(options: ClaudeModelProviderOptions);
  complete(request: ModelRequest): Promise<ModelResponse>;
}
```

- The constructor builds one SDK client with `maxRetries: 0`.
- `complete` calls `messages.create` with `model: request.modelId`, `max_tokens: request.maxOutputTokens`, `system: request.instructions`, and one user message holding `request.untrusted`. It passes `timeout: request.timeoutMs` as a request option. It sends no sampling or thinking field.
- A response maps as follows:
  - `stop_reason` `refusal` gives `failed` with `refusal`.
  - `stop_reason` `max_tokens` gives `failed` with `truncated`.
  - Otherwise it joins the text blocks in order and gives `completed` with `usage.input_tokens` and `usage.output_tokens`.
- An error maps by SDK class, most specific first:
  - `RateLimitError` to `rate-limited`.
  - `AuthenticationError` and `PermissionDeniedError` to `auth`.
  - `BadRequestError` and any other 4xx to `invalid-request`.
  - `APIConnectionTimeoutError` to `timeout`, then `APIConnectionError` to `network`.
  - Any other `APIError` to `provider-error`.
- `detail` holds the error class name and the HTTP status only, never the response body or a header.
- No file in the repository holds a model id or a key. Tests use the model id `test-model` and the key `test-key`.

## Acceptance Criteria
- [ ] AC-1: a reply maps to the port
  - Given a local HTTP server that answers `/v1/messages` with two text blocks, `stop_reason` `end_turn`, and usage 12 and 34
  - When `complete` runs
  - Then it returns `completed` with the joined text and tokens 12 and 34. The server saw the model id, the system text, one user message, `max_tokens`, and the key header
- [ ] AC-2: each fault maps to a category
  - Given the server answers 429, 401, 400, 500, `stop_reason` `refusal`, `stop_reason` `max_tokens`, and a reply slower than the timeout
  - When `complete` runs for each
  - Then the categories are `rate-limited`, `auth`, `invalid-request`, `provider-error`, `refusal`, `truncated`, and `timeout`. Each 4xx and 5xx reached the server once
- [ ] AC-3: no secret leaves in the detail
  - Given the server answers 401 with a body that holds the key
  - When `complete` runs
  - Then the detail holds the class name and the status, and not the key

## Dependencies
- REQ-020 for the port types.
