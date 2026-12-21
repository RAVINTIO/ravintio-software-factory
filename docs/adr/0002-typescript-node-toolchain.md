---
title: "ADR 0002: TypeScript 7 on Node 26 with pnpm, Vitest, and StrykerJS"
summary: "The workspace runs strict TypeScript 7 on Node 26 LTS through type stripping, with pnpm 12, Vitest 5, and StrykerJS 10."
status: "accepted"
component: "workspace"
version: "0.1.0"
---
# ADR-0002 - TypeScript 7 on Node 26 with pnpm, Vitest, and StrykerJS

**Feature:** 0000001-walking-skeleton
**Component:** workspace
**Decided by:** agent
**Date:** 2026-12-21T08:21:53Z

## Context

The north star names TypeScript and Node.js and requires current stable releases. It also makes mutation testing mandatory. On 2026-12-21T08:21:53Z the current releases are Node 26.15.1 LTS, TypeScript 7.1.2, pnpm 12.30.1, Vitest 5.1.2, and StrykerJS 10.2.0.

## Decision

- Run Node 26 LTS. Node strips TypeScript types at run time, so components ship sources and need no build step.
- Use TypeScript 7 for type checks only, with `noEmit`, `strict`, and `erasableSyntaxOnly`.
- Use pnpm 12 workspaces with a committed lockfile.
- Use Vitest 5 for tests and StrykerJS 10 with its Vitest runner for mutation tests.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Node 24 | Wider tool support | In maintenance, not active LTS | The brief asks for active LTS |
| A `tsc` build step | Works on any Node | Extra output to keep in step | Type stripping removes it |
| Jest | Mature | Slower ESM support | Vitest runs ESM TypeScript natively |
| npm workspaces | No extra tool | Weaker lockfile and filter commands | pnpm gives strict, fast installs |

## Consequences

**Positive:**
- One check command covers types, tests, and mutants with no build output.

**Negative:**
- Sources may use only erasable TypeScript syntax, so no enums or parameter properties.

**Risks:**
- New major releases may lag in plugin support. ESLint waits for row 9 for that reason.
