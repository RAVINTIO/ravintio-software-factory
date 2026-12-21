---
title: "Discovery - 0000003-coverage-catalogue"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000003-coverage-catalogue

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000002-durable-workflow-store-2026-12-21/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main eefa702 after PR #2 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.2.0`. Next minor: `0.3.0`.
- Prior features: `0000001-walking-skeleton` (state machine, use cases, demo) and `0000002-durable-workflow-store` (PostgreSQL stores, work leases).
- Constraining ADRs: ADR-0002 toolchain, ADR-0003 layout, ADR-0004 application owns workflow data, ADR-0006 `pg` with plain SQL migrations, ADR-0007 adapters component.
- Component map: `domain` (pure rules), `application` (use cases and ports), `test-support` (fakes and contract suites), `adapters` (PostgreSQL).
- Brief 5.1 lists the fields of a catalogue entry:
  - environment and allowed hosts
  - auth method and test account
  - start route, setup, and cleanup
  - viewports, browsers, and checks
  - risk, traffic, and business priority
  - owner and review date
- Brief 5.2 needs discovery to select an approved item and record the rationale. Brief 11 models the coverage item and its version.
- No catalogue, host check, or selection code exists yet.
- The workspace has no schema validation library. ADR-0002 keeps dependencies small.
