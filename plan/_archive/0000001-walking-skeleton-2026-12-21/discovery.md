---
title: "Discovery - 0000001-walking-skeleton"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000001-walking-skeleton

> Created at the start of discovery (P0), before the first coaching question, in every adoption mode.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.
> Unreadable signal: say so, and coaching proceeds.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `greenfield` |
| Detection signal | `no plan/_archive/, no docs/about.md, no ravintio-overrides/, src/ holds only README.md` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3, origin/main c87d4bb is an ancestor of HEAD, first feature so no prior merge` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Greenfield

- Repo instructions (`ravintio-overrides/instructions/`): None
- Version baseline: `0.1.0`
- `product.yml`: absent. No product id yet.
- Baseline suite: none. `baselineCommand` absent.
- Backlog: 0 open entries, 0 stale.
- Toolchain in the container: Node v22.23.5, pnpm 10.28.0, Docker 29.9.3, psql 16.15.
- Current Node LTS on nodejs.org: v26.15.1 (Lithium), released 2026-12-17.
- Current stable releases on npm: pnpm 12.30.1, typescript 7.1.2, vitest 5.1.2, @stryker-mutator/core 10.2.0, @stryker-mutator/vitest-runner 10.2.0, @types/node 26.6.12, zod 4.6.7.
- CI: `.github/workflows/ravintio.yml` runs pack checks only. No build or test job exists.
- Build brief: `Autonomous_Defect_Discovery_Full_Build_Brief.md`, sections 6, 8, 11, and 12 apply to this row.
