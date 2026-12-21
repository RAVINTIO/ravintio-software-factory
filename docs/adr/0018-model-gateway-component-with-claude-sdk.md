---
title: "ADR 0018: A model-gateway component holds provider adapters behind an application port"
summary: "Application owns the provider-neutral ModelProvider port and callModel. A new model-gateway component holds the Claude adapter on the official SDK."
status: "proposed"
component: "model-gateway"
version: "0.6.0"
---
# ADR-0018 - A model-gateway component holds provider adapters behind an application port

**Feature:** 0000006-model-gateway
**Component:** model-gateway
**Decided by:** agent
**Date:** 2026-12-21T11:29:38Z

## Context

Brief section 7 asks for a provider-neutral gateway with an adapter for Claude and later providers. Brief section 8 names a `packages/model-gateway` package. ADR-0003 maps each brief package to a component under `src/`. The browser component already implements an application port the same way (ADR-0012). The Claude API reference requires the official `@anthropic-ai/sdk` package for TypeScript code.

## Decision

- Application owns the `ModelProvider` port, the `ModelCallStore` port, and `callModel`. The port carries no SDK type.
- A new `src/model-gateway` component holds `ClaudeModelProvider`. It is the only component that imports `@anthropic-ai/sdk`.
- The adapter pins `@anthropic-ai/sdk` 1.23.0, the current stable release.
- The adapter takes the model id, the API key, and an optional base URL from its caller. The repository holds no model id and no key.
- The adapter sets SDK retries to zero. Each failure reaches the call record once, with its category.
- Tests run the adapter against a local HTTP server. No test calls a live provider.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Raw `fetch` to the Messages API | No new dependency | The Claude API reference requires the SDK. Error mapping by hand | The SDK gives typed errors and tracks API changes |
| The adapter inside adapters | One fewer component | Adapters would mix PostgreSQL and model code | ADR-0007 keeps adapters for storage |
| A provider-neutral library | Many providers at once | A large dependency for one provider today | One port plus one adapter is smaller |

## Consequences

**Positive:**
- A second provider adds one class in model-gateway and no change to application.

**Negative:**
- No test proves a live call until an operator supplies a credential.
