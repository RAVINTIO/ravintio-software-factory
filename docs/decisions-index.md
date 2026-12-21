# Decisions Index

> This doc lists each decision record in `docs/adr/`.

## All decision records

| ADR | Title | Status |
|-----|-------|--------|
| [ADR-0001](adr/0001-roadmap-split.md) | Roadmap split into nine vertical slices | accepted |
| [ADR-0002](adr/0002-typescript-node-toolchain.md) | TypeScript 7 on Node 26 with pnpm, Vitest, and StrykerJS | accepted |
| [ADR-0003](adr/0003-component-layout.md) | Brief packages live as components under src | accepted |
| [ADR-0004](adr/0004-finding-data-ownership.md) | The application component owns finding state and events | accepted |
| [ADR-0005](adr/0005-dev-advisory-overrides.md) | Override qs and minimatch under StrykerJS | accepted |
| [ADR-0006](adr/0006-postgres-with-pg-and-sql-migrations.md) | PostgreSQL through pg with plain SQL migrations | proposed |
| [ADR-0007](adr/0007-adapters-component.md) | An adapters component holds infrastructure code | proposed |
| [ADR-0008](adr/0008-work-lease-model.md) | Work leases with expiry and compare-and-swap tokens | proposed |

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The agent decided it in the current run. Ship sets it to accepted |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
