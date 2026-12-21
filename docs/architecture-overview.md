# Architecture Overview

> This doc describes the system as it is. Its manifest in `docs/manifest/` fixes its scope.

## System Summary

The north star is a system that discovers, triages, and prepares fixes for customer-visible web defects. The system holds the workflow core: a finding state machine, the use cases that apply it, and deterministic fakes. A demo walks one finding from Candidate to PrOpen. PostgreSQL adapters keep findings, events, work leases, and coverage selections durable. A versioned coverage catalogue lists the approved journeys and hosts. A scoring rule picks the next journey, viewport, and browser to test.

## Components

| Component | Type | Purpose | Status |
|-----------|------|---------|--------|
| domain | library | Decides finding transitions by state and role and builds frozen events | active |
| application | library | Applies domain decisions through ports with concurrency and idempotency checks | active |
| test-support | library | Deterministic fakes for every application port, and contract suites for the two store ports | active |
| adapters | library | PostgreSQL stores for findings and work leases, and schema migrations | active |

## Communication Patterns

```mermaid
flowchart LR
    W[worker or demo] -->|use case call| A[application]
    A -->|decideTransition, createCandidate| D[domain]
    A -->|decideLease, selectCoverage| D
    C[coverage catalogue JSON] -->|parseCatalogue| D
    A -->|FindingStore, LeaseStore, CoverageSelectionStore, Clock, IdGenerator, SecurityEventSink| P[port adapters]
    T[test-support] -.implements.-> P
    G[adapters] -.implements.-> P
    G -->|SQL| DB[(PostgreSQL)]
```

## Data Ownership

| Data Store | Owner | Consumers |
|------------|-------|-----------|
| Findings, transition events, idempotency records, work leases, coverage selections | application | adapters stores them through the ports |

## External Dependencies

| Dependency | Type | Components That Use It |
|-----------|------|----------------------|
| Node.js 26 | runtime | all |
| TypeScript 7, Vitest 5, StrykerJS 10 | npm, dev only | all |
| `pg` 8 | npm, runtime | adapters |
| PostgreSQL 19 | database, CI service | adapters |

## Key Architectural Decisions

- [ADR-0001](adr/0001-roadmap-split.md): the roadmap ships nine vertical slices.
- [ADR-0002](adr/0002-typescript-node-toolchain.md): TypeScript 7 runs on Node 26 through type stripping, with pnpm, Vitest, and StrykerJS.
- [ADR-0003](adr/0003-component-layout.md): brief packages live as components under `src/`.
- [ADR-0004](adr/0004-finding-data-ownership.md): the application component owns finding state and events.
- [ADR-0006](adr/0006-postgres-with-pg-and-sql-migrations.md): PostgreSQL through `pg` with plain SQL migrations.
- [ADR-0007](adr/0007-adapters-component.md): a separate adapters component holds the PostgreSQL code.
- [ADR-0008](adr/0008-work-lease-model.md): a work lease with a token and an expiry guards each finding.
- [ADR-0009](adr/0009-coverage-catalogue-format.md): the catalogue is one JSON file, checked by a domain parser with no schema library.
- [ADR-0010](adr/0010-coverage-selection-scoring.md): selection scores each combination by priority and staleness.
- [ADR-0011](adr/0011-coverage-selection-records.md): coverage selections live in an additive table that application owns.
