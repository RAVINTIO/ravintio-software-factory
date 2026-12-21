# RAVINTIO Defect Discovery

This repository builds a controlled system that discovers customer-visible web defects, triages them, and prepares small pull requests for human review. The goal and limits are in `plan/north-star.md`. The full specification is in `Autonomous_Defect_Discovery_Full_Build_Brief.md`. The feature order is in `plan/roadmap.md`.

## Requirements

- Node.js 26 LTS
- pnpm 12
- PostgreSQL 16 or later for the adapter tests. Set `DATABASE_URL` to a database the tests may write to. Without it, the adapter tests skip
- Chromium for the browser tests. Run `pnpm --filter @ravintio/browser exec playwright install chromium`, or set `CHROMIUM_EXECUTABLE_PATH` to a local Chromium build

## Commands

| Command | Effect |
|---------|--------|
| `pnpm install --frozen-lockfile` | Installs the locked dependencies |
| `pnpm check` | Runs type checks, tests, and mutation tests, and stops at the first failure |
| `pnpm demo` | Walks one finding from Candidate to PrOpen and prints its events as JSON lines |
| `pnpm catalogue:check {file}` | Checks a coverage catalogue file. It prints one line per error and exits 1 on any error |

## Layout

Each brief package is a component under `src/` (ADR-0003).

| Brief path | Component |
|------------|-----------|
| `packages/domain` | `src/domain/` |
| `packages/application` | `src/application/` |
| `packages/adapters` | `src/adapters/` |
| `packages/test-support` | `src/test-support/` |
| `packages/browser` | `src/browser/` |

Later roadmap rows add the other brief packages and apps. See `docs/component-registry.md` for the current list and `docs/architecture-overview.md` for how they fit together.
