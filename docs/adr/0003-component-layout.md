---
title: "ADR 0003: Brief packages live as components under src"
summary: "Each package from brief section 8 becomes a component folder under src with its own manifest."
status: "proposed"
component: "workspace"
version: "0.1.0"
---
# ADR-0003 - Brief packages live as components under src

**Feature:** 0000001-walking-skeleton
**Component:** workspace
**Decided by:** agent
**Date:** 2026-12-21T08:21:53Z

## Context

Brief section 8 suggests `apps/` and `packages/` folders. The pack requires each component under `src/{component-id}/` with a `component.yml` manifest and `docs/`.

## Decision

Each brief package or app becomes one folder under `src/`, named by its brief name without the prefix. This row adds `src/domain`, `src/application`, and `src/test-support`. Later rows add `src/adapters`, `src/browser`, `src/model-gateway`, `src/observability`, and one folder per worker app. Package names use the `@ravintio/` scope, such as `@ravintio/domain`.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| `apps/` and `packages/` as in the brief | Matches the brief text | Breaks the pack layout, hooks, and CI parity check | The brief says to prefer this shape, not to require it |
| One package | Fewer files | Domain purity is harder to enforce | Brief section 8 asks for isolated domain packages |

## Consequences

**Positive:**
- Pack hooks, manifests, and the CI parity check work unchanged.

**Negative:**
- Apps and libraries share one folder level, so names must stay clear.

**Risks:**
- A reader of the brief may look for `apps/`. The README maps each brief path to its folder.
