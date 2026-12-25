---
title: "Discovery - 0000009-hardening-and-runbooks"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000009-hardening-and-runbooks

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000008-operations-and-observability-2026-12-25/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main eebe4d2 after PR #8 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.8.0`. Next minor: `0.9.0`.
- Prior features: rows 1 to 8 shipped the workflow core, the PostgreSQL stores, discovery, triage, the model gateway, the fixer, worker controls, and telemetry.
- Constraining ADRs:
  - ADR-0004: application owns workflow data.
  - ADR-0006 and ADR-0007: plain SQL migrations in the adapters component.
  - ADR-0014: `redactText` in the domain removes keys, tokens, bearer values, emails, and secret URL parts.
  - ADR-0024: `runWorkerStep` stores the step command as JSON and refuses a repository URL with a user name or password.
  - ADR-0026: `worker_checkpoints.replay_of` references `worker_checkpoints(id)` with no delete rule.
- The feature 8 security report left these open:
  - S-006: a catalogue route or other URL with a token in its query lands unredacted in a checkpoint.
  - S-008: checkpoints have no retention rule.
- The human asked for a gitleaks-style secret scan in local checks and CI. GitHub push protection flagged a fake test token in feature 7.
- `gitleaks` v8.30.1 is the newest release on the Go module proxy, published 2026-02-21. Its module path is `github.com/zricethezav/gitleaks/v8`.
- This environment can reach `proxy.golang.org` but not the gitleaks release pages. `go install` through the module proxy checks each module against the Go checksum database.
- A scan of the working tree and the 12 local commits with the default rules found no leaks.
- CI runs on `ubuntu-latest`. `ci.yml` pins each action by commit hash.
- Brief 15 asks for runbooks on pause, recovery, replay, credential revocation, retention, and false positives. Brief 8 puts runbooks under `docs`.
- No Docker daemon runs in this environment. The client is present, but the socket is absent. Row 11 needs a sandbox design that accounts for this.
- No repo instructions exist under `ravintio-overrides/instructions/`.

## Release sizing

`product.yml` sets no `releaseSize`, so the budget is 8 points.

| Candidate | Class | Points | Row |
|-----------|-------|--------|-----|
| Secret scan in local checks and CI | M | 2 | 9 |
| Credential check on stored step commands | S | 1 | 9 |
| Checkpoint retention | M | 2 | 9 |
| Durable store for security events | M | 2 | 9 |
| Operator identity for worker controls | M | 2 | 10 |
| Cost limits on model calls | M | 2 | 10 |
| Resilience and security tests | M | 2 | 10 |
| Weekly mutation campaign | S | 1 | 10 |
| Fix check sandbox | L | 4 | 11 |
| Worker runtime and operator CLI | L | 4 or more | 12 |
| Runbooks | M | 2 | 13 |

Row 9 holds 7 points. No process wires the real adapters yet, so no runbook could name a command. The runbooks therefore follow the worker runtime.

Denied actions reach only the in-memory `RecordingSecuritySink` today. No adapter stores them.

## Backlog

- No open entries.
