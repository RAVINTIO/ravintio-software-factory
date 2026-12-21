# Execution Plan - model-gateway

**Feature:** 0000006-model-gateway
**Version:** 0.6.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-018-output-contract.md](requirements/req-018-output-contract.md) | The output check and the output policy |
| [req-019-request-guard.md](requirements/req-019-request-guard.md) | The request guard, the cost estimate, and the prompt check |
| [req-020-model-call.md](requirements/req-020-model-call.md) | `callModel`, both ports, the fakes, the store, and migration 0006 |
| [req-021-claude-adapter.md](requirements/req-021-claude-adapter.md) | The `model-gateway` component and `ClaudeModelProvider` |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-026 | Performance | Gateway overhead of one `callModel` call with fakes | under 20 ms | Unit test timing |
| NFR-027 | Quality | Domain mutation score | 90 or more | StrykerJS break threshold |
| NFR-028 | Quality | Application mutation score | 80 or more | StrykerJS break threshold |
| NFR-029 | Security | Calls by a role outside the prompt allowlist | 0 provider calls | Unit test on the scripted provider |
| NFR-030 | Privacy | Sent text in a model call record | 0 records with the text | Contract test on both stores |
| NFR-031 | Cost | Output tokens per call | at most the prompt's `maxOutputTokens` | Adapter test on the request body |

## API Summary

No HTTP API. Package APIs are in the requirement files.

## Data Model Summary

The full shape is in `src/application/docs/data-contract.md`.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| ModelCall | application | id, correlationId, promptId, outcome | one per `callModel` run |

## Component Interactions

```mermaid
flowchart LR
    C[callModel] -->|guardModelRequest, checkOutputPolicy| D[domain]
    C -->|ModelProvider| G[model-gateway]
    C -->|ModelCallStore| P[adapters]
    G -->|Messages API| A[(Claude API)]
    P -->|SQL| DB[(PostgreSQL)]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change: `Dependencies` gains `models` and `modelCalls` | `src/application/test/test-req-003-transition-use-case.test.ts`, `test-req-004-demo-walk.test.ts`, `test-req-006-lease-use-cases.test.ts`, `test-req-010-select-next-coverage.test.ts`, `test-req-012-record-observation.test.ts`, `test-req-013-run-discovery.test.ts`, `test-req-016-candidate-signals.test.ts`, `test-req-017-triage-run.test.ts` (all call `fakeDependencies`) | U3 |
| Public interface change: `SecurityEvent` gains `denied-model-call` | none found | U3 |
| New migration file | `src/adapters/test/test-req-007-postgres-adapters.test.ts` counts `.sql` files against `schema_migrations` | U3 |
| New component | root `vitest.config.ts` projects glob picks up `src/model-gateway/vitest.config.ts` | U4 |
| New test file | `vitest.config.ts` projects glob picks up new files in each component | U1, U2, U3, U4 |

## Branch-point reads

Base: `origin/main` at beda11a.

| File | Commit read | Unit |
|------|-------------|------|
| src/domain/src/index.ts | beda11a | U1, U2 |
| src/domain/src/model-output.ts | new | U1 |
| src/domain/src/model-request.ts | new | U2 |
| src/application/src/ports.ts | beda11a | U3 |
| src/application/src/index.ts | beda11a | U3 |
| src/application/src/model-call.ts | new | U3 |
| src/test-support/src/index.ts | beda11a | U3 |
| src/test-support/src/fake-dependencies.ts | beda11a | U3 |
| src/test-support/src/contracts.ts | beda11a | U3 |
| src/adapters/src/index.ts | beda11a | U3 |
| src/adapters/migrations/0006-model-calls.sql | new | U3 |
| src/model-gateway/src/claude-provider.ts | new | U4 |
| src/model-gateway/package.json | new | U4 |
| package.json | c75d7b2 | U4 |
| pnpm-lock.yaml | 49b0d0b | U4 |
| docs/architecture-overview.md | beda11a | U5 |
| docs/component-registry.md | beda11a | U5 |
| docs/dependency-graph.md | beda11a | U5 |
| docs/decisions-index.md | beda11a | U5 |
| README.md | beda11a | U5 |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1 | none | `src/domain/src/model-output.ts`, domain index, domain test | 1 | U2 writes the same domain index | none |
| U2 | U1 | `src/domain/src/model-request.ts`, domain index, domain test | 2 | U3 calls its guard and its cost rule | none |
| U3 | U1, U2 | model ports, `callModel`, fakes, contract, PostgreSQL store, migration 0006 | 3 | U4 implements its provider port | PostgreSQL test database |
| U4 | U3 | `src/model-gateway/`, `pnpm-lock.yaml` | 4 | U5 documents the new component | `pnpm-lock.yaml` |
| U5 | U4 | `docs/architecture-overview.md`, `docs/component-registry.md`, `docs/dependency-graph.md`, `docs/decisions-index.md`, component docs, README | 5 | it describes every unit | none |

Living docs unit: U5.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-004 | A fake Messages API server is a fair adapter test | A live call fails on a field the fake omits |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
