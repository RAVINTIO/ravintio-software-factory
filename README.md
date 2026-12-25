# RAVINTIO Defect Discovery

This repository builds a controlled system that discovers customer-visible web defects, triages them, and prepares small pull requests for human review. The goal and limits are in `plan/north-star.md`. The full specification is in `Autonomous_Defect_Discovery_Full_Build_Brief.md`. The feature order is in `plan/roadmap.md`.

## Workflow so far

1. Discovery runs one catalogue journey in Chromium and stores redacted, bounded evidence.
2. It records one Candidate finding for each signal in that evidence.
3. Triage merges repeats under one dedup key. It promotes a finding to Ready, defers it, or rejects it by `triage-policy/v1`.
4. The fixer reproduces a Ready finding and asks the model for one source change and one test. A fixed policy checks the change, and a regression proof runs the test before and after it. The fixer then opens one pull request for human review. Each check runs in a sandbox with no network, inside resource limits, and never as host root. The [fix check sandbox runbook](docs/runbooks/fix-check-sandbox.md) covers host set-up and failures.

A model gateway serves the fixer. It refuses a caller outside the prompt's role list and redacts the input. Only output that meets the prompt contract counts as a proposal. The gateway also denies a call once the estimated spend in a time window reaches a set limit.

Each discovery, triage, and fix step can run through one worker gate. A human pauses, drains, revokes, or resumes a worker, and each control leaves an audit event. A control takes effect at the next step. A human also needs an id that the operator directory lists. That directory is a JSON file that a human edits, and the system only reads it. The gate stores a checkpoint for each step it runs, and a human can replay it.

The gate refuses a step whose command holds a credential, so no checkpoint stores one. A human prunes old finished and failed checkpoints, and the store keeps each replay chain whole. The PostgreSQL adapter can store each security event, such as a denied action or a blocked request. Each actor or catalogue entry gets at most 100 stored events in 60 minutes, and a counter records the rest. A listed human operator can prune events older than a set age of 90 to 3650 days.

The use cases emit spans and metrics through a telemetry port, with allowlisted attributes only. The OpenTelemetry adapter needs an SDK and an exporter that the operator registers.

No step merges, deploys, or releases code. The fixer stops at an open pull request.

CI downloads the gitleaks release archive and checks its SHA-256 before use. A second workflow runs `pnpm mutate` each Monday and on demand.

## Requirements

- Node.js 26 LTS
- pnpm 12
- PostgreSQL 16 or later for the adapter tests. Set `DATABASE_URL` to a database the tests may write to. Without it, the adapter tests skip
- gitleaks v8.30.1 for the secret scan. Run `go install github.com/zricethezav/gitleaks/v8@v8.30.1`, then add `$(go env GOPATH)/bin` to `PATH`
- Linux with util-linux and unprivileged user namespaces for the sandbox tests. With `REQUIRE_SANDBOX=1`, a host that cannot sandbox fails the sandbox readiness tests. Without it, the tests that start a sandbox skip
- Chromium for the browser tests. Run `pnpm --filter @ravintio/browser exec playwright install chromium`, or set `CHROMIUM_EXECUTABLE_PATH` to a local Chromium build

## Commands

| Command | Effect |
|---------|--------|
| `pnpm install --frozen-lockfile` | Installs the locked dependencies |
| `pnpm check` | Runs the secret scan, the lint, type checks, tests, and mutation tests, and stops at the first failure |
| `pnpm secrets` | Scans the whole git history with gitleaks and `.gitleaks.toml` |
| `pnpm lint` | Runs oxlint with type-aware rules over `src`. Any finding fails it |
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
| `packages/model-gateway` | `src/model-gateway/` |
| `packages/observability` | `src/observability/` |
| `packages/adapters`, external APIs (ADR-0021) | `src/repository/` |
| repository checks (ADR-0027) | `src/quality-gates/` |

Later roadmap rows add the other brief packages and apps. See `docs/component-registry.md` for the current list and `docs/architecture-overview.md` for how they fit together.
