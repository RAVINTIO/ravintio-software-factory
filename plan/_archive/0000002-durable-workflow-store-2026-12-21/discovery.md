---
title: "Discovery - 0000002-durable-workflow-store"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000002-durable-workflow-store

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000001-walking-skeleton-2026-12-21/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main c442bee after PR #1 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.1.0`. Next minor: `0.2.0`.
- Prior features: `0000001-walking-skeleton`, 2026-12-21, workspace, CI, state machine, use cases, demo.
- Constraining ADRs: ADR-0002 toolchain, ADR-0003 layout under `src/`, ADR-0004 application owns finding data, ADR-0005 dev overrides.
- Component map: `domain` (pure rules), `application` (use cases and ports, owns finding data), `test-support` (fakes).
- Baseline: 495 tests pass. Mutation: domain 100, application 94.17.
- Toolchain: PostgreSQL 16.15 server binaries in the container, no Docker daemon. Docker Hub lists `postgres:19.0` as the newest tag.
- npm: `pg` 8.23.1 and `@types/pg` 8.23.1 are the latest releases.
- The `FindingStore` port has `get`, `events`, `outcomeFor`, and `commit`. Only `InMemoryFindingStore` implements it.
- No lease concept exists in code yet.
