# Architecture Overview

> This doc describes the system as it is. Its manifest in `docs/manifest/` fixes its scope.

## System Summary

The system discovers, triages, and fixes customer-visible web defects around a finding state machine. PostgreSQL keeps data durable. A versioned catalogue lists approved journeys and hosts, and a scoring rule picks the next test. Chromium loads the journey and blocks hosts outside its catalogue entry. Application redacts and bounds evidence before storage. Discovery records one Candidate for each signal. Triage merges repeats and promotes a finding to Ready, both by versioned rules. A model gateway checks and records each model call, within a spend limit. The fixer reproduces a Ready finding and asks the model for one source change and one test. A fixed policy and a regression proof check the change. The fixer then opens one pull request for each finding. A human whose id the operator directory lists controls each worker, and a worker gate checkpoints each step it runs. The gate refuses a step whose command holds a credential. Application limits stored security events, and a human prunes old ones. Use cases emit spans and metrics to OpenTelemetry.

## Components

| Component | Type | Purpose | Status |
|-----------|------|---------|--------|
| domain | library | Decides finding transitions, extracts signals, builds dedup keys, and applies the triage policy | active |
| application | library | Applies domain decisions through ports with concurrency and idempotency checks | active |
| test-support | library | Fakes for every application port, contract suites, and fault and hostile-input fixtures | active |
| adapters | library | PostgreSQL stores, a file evidence store, and schema migrations | active |
| browser | library | Runs one journey in Playwright Chromium and blocks hosts that the entry does not allow | active |
| model-gateway | library | Implements the model provider port with the Claude SDK | active |
| repository | library | Implements the fix workspace port with git and a check sandbox, and the pull request port with GitHub REST | active |
| observability | library | Implements the telemetry port on the OpenTelemetry API | active |
| quality-gates | tests only | Tests the secret scan, the lint, and the CI workflows | active |

## Communication Patterns

```mermaid
flowchart LR
    W[worker or demo] -->|use case call| A[application]
    H[human operator] -->|controlWorker, replayCheckpoint, pruneCheckpoints, pruneSecurityEvents| A
    A -->|decideWorkerControl, mayStartStep, hasCredential| D
    A -->|WorkerStore, pruneCheckpoints| P
    A -->|OperatorDirectory| P
    H -->|edits| OD[(operator directory JSON)]
    G -->|reads once| OD
    A -->|checkSpendLimit, decideSpend| D
    A -->|record, countSince, pruneBefore| ES[SecurityEventStore]
    T -.implements.-> ES
    G -.implements.-> ES
    A -->|Telemetry| O[observability]
    O -->|OpenTelemetry API| SDK[operator's SDK and exporter]
    A -->|decideTransition, createCandidate| D[domain]
    A -->|decideLease, selectCoverage, redact, boundEvidence| D
    A -->|extractSignals, dedupBasis, decideTriage| D
    A -->|checkPromptDefinition, guardModelRequest, checkOutputPolicy, estimateCost| D
    A -->|checkChangeSet, decideRegressionProof, fixBranchName, renderPullRequest| D
    A -->|FixWorkspaceFactory, PullRequestHost| R[repository]
    R -->|git clone and push| GR[(target repository)]
    R -->|pulls REST API| GH[GitHub]
    A -->|ModelProvider| M[model-gateway]
    M -->|Messages API| L[Claude API]
    A -->|JourneyRunner| B[browser]
    B -->|Chromium, allowed hosts only| S[staging site]
    C[coverage catalogue JSON] -->|parseCatalogue| D
    G -->|parseOperatorDirectory| D
    A -->|FindingStore, LeaseStore, CoverageSelectionStore, ObservationStore, EvidenceStore, FindingSignalStore, TriageStore, ModelCallStore, Clock, IdGenerator| P[port adapters]
    T[test-support] -.implements.-> P
    G[adapters] -.implements.-> P
    G -->|SQL| DB[(PostgreSQL)]
    G -->|files by digest| FS[(evidence folder)]
```

## Data Ownership

| Data Store | Owner | Consumers |
|------------|-------|-----------|
| Findings, events, idempotency records, work leases, coverage selections, observations, finding signals, dedup keys, triage decisions, model calls, worker controls, control events, worker checkpoints, security events | application | adapters stores them through the ports |
| Operator directory file | human operator | adapters reads it, and no component writes it |

## External Dependencies

| Dependency | Type | Components That Use It |
|-----------|------|----------------------|
| Node.js 26 | runtime | all |
| TypeScript 7, Vitest 5, StrykerJS 10 | npm, dev only | all |
| `pg` 8 | npm, runtime | adapters |
| PostgreSQL 19 | database, CI service | adapters |
| `playwright` 1.66 and Chromium | npm, runtime | browser |
| `@anthropic-ai/sdk` 1.23 and the Claude Messages API | npm and API, runtime | model-gateway |
| `git`, util-linux, and the GitHub REST API pulls endpoint | program and API, runtime | repository |
| `@opentelemetry/api` 1.10 | npm, runtime | observability |
| gitleaks 8 | program, local and CI | quality-gates |
| oxlint 1.99 and `oxlint-tsgolint` 7.1 | npm, dev only | all |

Application owns the evidence files in the folder that a worker passes to `FileEvidenceStore`.

## Key Architectural Decisions

- [ADR-0001](adr/0001-roadmap-split.md) and [ADR-0002](adr/0002-typescript-node-toolchain.md): vertical slices, on TypeScript 7 and Node 26.
- [ADR-0003](adr/0003-component-layout.md) and [ADR-0004](adr/0004-finding-data-ownership.md): packages are components under `src/`. Application owns finding state and events.
- [ADR-0006](adr/0006-postgres-with-pg-and-sql-migrations.md) and [ADR-0007](adr/0007-adapters-component.md): adapters use `pg` and SQL migrations. [ADR-0008](adr/0008-work-lease-model.md): a work lease with an expiry guards each finding.
- [ADR-0009](adr/0009-coverage-catalogue-format.md): a domain parser checks one JSON catalogue. [ADR-0010](adr/0010-coverage-selection-scoring.md) and [ADR-0011](adr/0011-coverage-selection-records.md): selection scores priority and staleness, and application records it.
- [ADR-0012](adr/0012-browser-component-with-playwright-chromium.md): a browser component runs Playwright Chromium. [ADR-0013](adr/0013-content-addressed-file-evidence-store.md) and [ADR-0014](adr/0014-redact-and-bound-before-storage.md): redacted, bounded artefacts live under SHA-256 digests.
- [ADR-0015](adr/0015-discovery-records-one-candidate-per-signal.md), [ADR-0016](adr/0016-versioned-dedup-key.md), and [ADR-0017](adr/0017-triage-policy-v1.md): one Candidate for each signal, merged and triaged by versioned rules.
- [ADR-0018](adr/0018-model-gateway-component-with-claude-sdk.md), [ADR-0019](adr/0019-model-output-contract.md), and [ADR-0020](adr/0020-model-call-records.md): a gateway holds providers, domain checks output, application records calls.
- [ADR-0021](adr/0021-repository-component-with-git-and-rest.md), [ADR-0022](adr/0022-fix-proposal-and-regression-proof.md), and [ADR-0023](adr/0023-one-branch-and-pull-request-per-finding.md): git and GitHub access, a regression proof for each fix, and one branch and pull request per finding.
- [ADR-0024](adr/0024-worker-controls-and-step-checkpoints.md), [ADR-0025](adr/0025-telemetry-port-on-the-opentelemetry-api.md), and [ADR-0026](adr/0026-additive-worker-tables.md): stored worker controls, a checkpoint for every step, allowlisted telemetry attributes, and three additive tables.
- [ADR-0027](adr/0027-gitleaks-secret-scan.md), [ADR-0028](adr/0028-refuse-credentials-in-steps-and-prune-checkpoints.md), and [ADR-0029](adr/0029-durable-security-events.md): scan history, refuse credentials, and keep security events. [ADR-0030](adr/0030-read-only-operator-directory.md) and [ADR-0031](adr/0031-spend-limit-on-model-calls.md): a read-only operator directory and a model spend limit. [ADR-0032](adr/0032-limit-on-stored-security-events.md), [ADR-0033](adr/0033-security-event-retention.md), and [ADR-0034](adr/0034-pinned-gitleaks-and-weekly-mutation.md): event limits, human pruning, and pinned CI.
- [ADR-0035](adr/0035-oxlint-with-type-aware-rules.md), [ADR-0036](adr/0036-transient-model-failures-keep-fix-in-progress.md), [ADR-0037](adr/0037-fault-and-hostile-input-fixtures.md), and [ADR-0038](adr/0038-triage-resumes-its-own-interrupted-claim.md): type-aware lint, outage-safe fixes, fault fixtures, and triage resume.
- [ADR-0039](adr/0039-namespace-sandbox-for-the-fix-check.md) and [ADR-0040](adr/0040-root-worker-runs-the-check-as-run-as-user.md): a check sandbox with no network and no host root.
