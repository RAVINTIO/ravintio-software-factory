---
title: "Discovery - 0000007-fixer-pull-request"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000007-fixer-pull-request

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000006-model-gateway-2026-12-21/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main 4ba2430 after PR #6 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.6.0`. Next minor: `0.7.0`.
- Prior features: rows 1 to 6 shipped the state machine, PostgreSQL stores, leases, the coverage catalogue, redacted observations, triage, and the model gateway.
- Constraining ADRs:
  - ADR-0004: application owns workflow data.
  - ADR-0008: a work lease with a token and an expiry guards each finding.
  - ADR-0014: redaction before storage.
  - ADR-0016: the versioned dedup key.
  - ADR-0019: model output must meet a versioned prompt contract. The schema subset grows by ADR.
- The state machine already holds `Ready` to `InProgress`, `InProgress` to `PrOpen`, and `InProgress` to `Blocked`, each for the `fixer` role. `PrOpen` takes an evidence reference.
- `callModel` returns only output that meets the prompt contract. Accepted output is a proposal and moves no finding.
- Brief 5.4 asks the fixer to lease one promoted finding and reproduce it in an isolated workspace. A new regression test must fail against the original code. The fixer then opens a linked pull request with evidence, diagnosis, tests, risk, and uncertainty.
- Brief 5.4 asks the fixer to block a finding when reproduction fails, acceptance is unclear, or the change is a product decision.
- Brief 6 asks for retry-safe external operations, with no duplicate branches or pull requests after a crash.
- Brief 10 permits repository writes only for branch and pull request operations. It asks for fixing in ephemeral sandboxes with restricted network access, and for a pull request rate limit.
- The north star limits the first release to an open pull request. Nothing may merge, approve, deploy, or release.
- No GitHub credential for a non-production repository exists in this environment. Tests use a local bare git repository and a local HTTP server for the host API.

## Backlog

- No open entries.
