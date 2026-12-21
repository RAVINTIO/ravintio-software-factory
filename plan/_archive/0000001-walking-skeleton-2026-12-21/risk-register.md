---
title: "Risk Register - walking-skeleton"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.1.0"
---
# Risk Register - walking-skeleton

**Feature:** 0000001-walking-skeleton
**Version:** 0.1.0
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | StrykerJS 10 may not support Vitest 5 | medium | medium | Run `pnpm mutate` in P2. If it fails, pin the newest Vitest the runner supports and record an ADR | open |
| R-002 | technical | Node type stripping may refuse workspace sources reached through `node_modules` links | medium | low | Run `pnpm demo` in P2. If it fails, import through relative paths or add a build step | open |
| R-003 | security | A missing row in the authority table lets a role skip a stage | low | high | Table-driven tests cover every state and role pair. Mutation threshold 90 on domain | open |
| R-004 | operational | Mutation runs push CI past 10 minutes | low | medium | Keep components small. Measure job time in P3 | open |
| R-005 | technical | An in-memory idempotency record differs from the later PostgreSQL one | medium | medium | Define the port contract in a shared test that row 2 reuses | open |

## Assumptions Logged as Risks

| ID | Assumption | Impact if Wrong | Status |
|----|-----------|----------------|--------|
| A-001 | Node 26 runs TypeScript sources with type stripping and no flag | Each component needs a `tsc` build step | open |
| A-002 | StrykerJS 10 runs on Vitest 5 | Pin an older Vitest | open |
