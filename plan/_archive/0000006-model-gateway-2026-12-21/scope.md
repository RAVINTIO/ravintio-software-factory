---
title: "Scope - model-gateway"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.6.0"
---
# Scope - model-gateway

**Feature:** 0000006-model-gateway
**Version:** 0.6.0

## In Scope
- The prompt and output schema types, `checkOutput`, and `checkOutputPolicy` in `src/domain` (REQ-018).
- `guardModelRequest` and `estimateCost` in `src/domain` (REQ-019).
- The `ModelProvider` and `ModelCallStore` ports, `callModel`, the fakes, the contract suite, the PostgreSQL store, and migration 0006 (REQ-020).
- `ClaudeModelProvider` in the new `src/model-gateway` component (REQ-021).

## Out of Scope
- Any worker that calls the gateway.
- Model-assisted triage.
- Live provider calls in tests.

## Deferred
- A cost budget per run or per day: row 9. Until then each prompt caps output tokens and each record holds its cost.
- Traces and metrics for model calls: row 8. Until then the call records hold latency and failures.
- A second provider adapter: no row yet. Until then the provider port keeps the gateway free of SDK types.
