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
| [ADR-0006](adr/0006-postgres-with-pg-and-sql-migrations.md) | PostgreSQL through pg with plain SQL migrations | accepted |
| [ADR-0007](adr/0007-adapters-component.md) | An adapters component holds infrastructure code | accepted |
| [ADR-0008](adr/0008-work-lease-model.md) | Work leases with expiry and compare-and-swap tokens | accepted |
| [ADR-0009](adr/0009-coverage-catalogue-format.md) | A JSON coverage catalogue checked by a hand-written domain parser | accepted |
| [ADR-0010](adr/0010-coverage-selection-scoring.md) | Score coverage combinations by priority and staleness | accepted |
| [ADR-0011](adr/0011-coverage-selection-records.md) | Store coverage selections in an additive table owned by application | accepted |
| [ADR-0012](adr/0012-browser-component-with-playwright-chromium.md) | A browser component runs Chromium through Playwright | accepted |
| [ADR-0013](adr/0013-content-addressed-file-evidence-store.md) | Store artefacts by SHA-256 digest behind an EvidenceStore port | accepted |
| [ADR-0014](adr/0014-redact-and-bound-before-storage.md) | Redact and bound evidence before it reaches any store | accepted |
| [ADR-0015](adr/0015-discovery-records-one-candidate-per-signal.md) | Discovery records one Candidate per signal | accepted |
| [ADR-0016](adr/0016-versioned-dedup-key.md) | A versioned deduplication key over normalised signals | accepted |
| [ADR-0017](adr/0017-triage-policy-v1.md) | Triage policy v1 promotes repeated defects only | accepted |
| [ADR-0018](adr/0018-model-gateway-component-with-claude-sdk.md) | A model-gateway component holds provider adapters behind an application port | accepted |
| [ADR-0019](adr/0019-model-output-contract.md) | Model output must meet a versioned prompt contract checked by domain code | accepted |
| [ADR-0020](adr/0020-model-call-records.md) | Store each model call in an additive table owned by application | accepted |
| [ADR-0021](adr/0021-repository-component-with-git-and-rest.md) | A repository component reaches git through its command line and the host through REST | accepted |
| [ADR-0022](adr/0022-fix-proposal-and-regression-proof.md) | A fix proposal names one source file and one test, and a regression proof gates it | accepted |
| [ADR-0023](adr/0023-one-branch-and-pull-request-per-finding.md) | One fix branch and one pull request per finding, checked before any new work | accepted |
| [ADR-0024](adr/0024-worker-controls-and-step-checkpoints.md) | Control workers by a stored state and gate every step with a checkpoint | accepted |
| [ADR-0025](adr/0025-telemetry-port-on-the-opentelemetry-api.md) | Emit telemetry through a port with an attribute allowlist, on the OpenTelemetry API | accepted |
| [ADR-0026](adr/0026-additive-worker-tables.md) | Store worker controls and checkpoints in three additive tables owned by application | accepted |
| [ADR-0027](adr/0027-gitleaks-secret-scan.md) | Scan the repository history with gitleaks in pnpm check and CI, with no path allowlist | accepted |
| [ADR-0028](adr/0028-refuse-credentials-in-steps-and-prune-checkpoints.md) | Refuse a worker step that holds a credential, and prune old checkpoints outside replay chains | accepted |
| [ADR-0029](adr/0029-durable-security-events.md) | Store security events in an additive PostgreSQL table owned by application | accepted |
| [ADR-0030](adr/0030-read-only-operator-directory.md) | Bind the human role to a read-only operator directory | accepted |
| [ADR-0031](adr/0031-spend-limit-on-model-calls.md) | Deny model calls once spend in a window reaches a limit | accepted |
| [ADR-0032](adr/0032-limit-on-stored-security-events.md) | Store at most 100 security events for each subject in 60 minutes | accepted |
| [ADR-0033](adr/0033-security-event-retention.md) | A human-only prune removes security events at least 90 days old | accepted |
| [ADR-0034](adr/0034-pinned-gitleaks-and-weekly-mutation.md) | CI checks a pinned gitleaks archive and runs mutation each week | accepted |
| [ADR-0035](adr/0035-oxlint-with-type-aware-rules.md) | oxlint with type-aware rules runs in the check | accepted |
| [ADR-0036](adr/0036-transient-model-failures-keep-fix-in-progress.md) | A transient model failure keeps a fix in progress | accepted |
| [ADR-0037](adr/0037-fault-and-hostile-input-fixtures.md) | Shared fault and hostile-input fixtures test each worker | accepted |
| [ADR-0038](adr/0038-triage-resumes-its-own-interrupted-claim.md) | Triage resumes its own interrupted claim | accepted |
| [ADR-0039](adr/0039-namespace-sandbox-for-the-fix-check.md) | Namespace sandbox for the fix check | proposed |
| [ADR-0040](adr/0040-root-worker-runs-the-check-as-run-as-user.md) | A root worker runs the check as its run-as user | proposed |

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The agent decided it in the current run. Ship sets it to accepted |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
