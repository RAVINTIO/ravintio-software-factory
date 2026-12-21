# Architecture Overview

> This doc describes the system as it is. Its manifest in `docs/manifest/` fixes its scope.

## System Summary

The north star is a system that discovers, triages, and prepares fixes for customer-visible web defects. The system holds the workflow core: a finding state machine, the use cases that apply it, and deterministic fakes. A demo walks one finding from Candidate to PrOpen.

## Components

| Component | Type | Purpose | Status |
|-----------|------|---------|--------|
| domain | library | Decides finding transitions by state and role and builds frozen events | active |
| application | library | Applies domain decisions through ports with concurrency and idempotency checks | active |
| test-support | library | Deterministic fakes for every application port | active |

## Communication Patterns

```mermaid
flowchart LR
    W[worker or demo] -->|use case call| A[application]
    A -->|decideTransition, createCandidate| D[domain]
    A -->|FindingStore, Clock, IdGenerator, SecurityEventSink| P[port adapters]
    T[test-support] -.implements.-> P
```

## Data Ownership

| Data Store | Owner | Consumers |
|------------|-------|-----------|
| Findings, transition events, idempotency records | application | none |

## External Dependencies

| Dependency | Type | Components That Use It |
|-----------|------|----------------------|
| Node.js 26 | runtime | all |
| TypeScript 7, Vitest 5, StrykerJS 10 | npm, dev only | all |

## Key Architectural Decisions

- [ADR-0001](adr/0001-roadmap-split.md): the roadmap ships nine vertical slices.
- [ADR-0002](adr/0002-typescript-node-toolchain.md): TypeScript 7 runs on Node 26 through type stripping, with pnpm, Vitest, and StrykerJS.
- [ADR-0003](adr/0003-component-layout.md): brief packages live as components under `src/`.
- [ADR-0004](adr/0004-finding-data-ownership.md): the application component owns finding state and events.
