---
title: "ADR 0005: Override qs and minimatch under StrykerJS"
summary: "pnpm overrides lift two dev-only transitive packages of StrykerJS past six moderate advisories."
status: "accepted"
component: "workspace"
version: "0.1.0"
---
# ADR-0005 - Override qs and minimatch under StrykerJS

**Feature:** 0000001-walking-skeleton
**Component:** workspace
**Decided by:** agent
**Date:** 2026-12-21T08:44:33Z

## Context

`pnpm audit` reported six moderate advisories at P3. Four affect `qs` 6.15.1 through `typed-rest-client`. Two affect `minimatch` 10.2.6. StrykerJS 10.2.0, the latest release, pulls in both. No StrykerJS release fixes them.

## Decision

Add `overrides` in `pnpm-workspace.yaml`: `qs` to ^6.17.2 and `minimatch` to ^11.0.20. The minimatch change is a major bump and the only available fix. The full `pnpm check` passes with both overrides, with the same mutation scores.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Accept the advisories | No change | Audit stays red. The north star asks for scanned dependencies | Moderate risk with a tested fix to hand |
| Drop StrykerJS | No advisories | Mutation testing is mandatory | Breaks a north-star limit |

## Consequences

**Positive:**
- `pnpm audit` reports no known vulnerabilities.

**Negative:**
- StrykerJS runs on a minimatch major it does not declare.

**Risks:**
- A StrykerJS glob edge case could change which files it mutates. Review the overrides at each StrykerJS upgrade and remove them once StrykerJS ships the fixes.
