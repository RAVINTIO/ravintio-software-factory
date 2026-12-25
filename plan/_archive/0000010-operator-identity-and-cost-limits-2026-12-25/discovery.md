---
title: "Discovery - 0000010-operator-identity-and-cost-limits"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000010-operator-identity-and-cost-limits

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000009-hardening-and-runbooks-2026-12-25/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main ce58bd4 after PR #9 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.9.0`. Next minor: `0.10.0`.
- Prior features: rows 1 to 9 shipped the workflow core, discovery, triage, the model gateway, and the fixer. Rows 8 and 9 added worker controls, telemetry, and hardening.
- Constraining ADRs:
  - ADR-0004: application owns workflow data.
  - ADR-0019: the model gateway records one `ModelCall` for every call, with an estimated cost.
  - ADR-0024: worker controls and replay accept only the `human` role.
  - ADR-0028: checkpoint pruning accepts only the `human` role.
  - ADR-0029: security events land in an additive PostgreSQL table as jsonb.
- The `human` role is a claim that the caller makes. `controlWorker`, `replayCheckpoint`, and `pruneCheckpoints` check the role and nothing else. Feature 9 security report S-007 left this open.
- `callModel` estimates the cost of each call with `estimateCost` and stores it in `model_calls.estimated_cost_usd`. Nothing stops a call when spend climbs.
- `model_calls.outcome` has a check constraint over five values. A new outcome value would need the constraint replaced.
- `ModelGatewayConfig` holds `modelId` and `pricing`. Six test files and `fix-finding.ts` build one.
- Worker control tests use the actor id `operator-1` for the human role.
- The north star forbids the system from changing permissions. A registry that the system writes would break that limit.
- No repo instructions exist under `ravintio-overrides/instructions/`.

## Release sizing

`product.yml` sets no `releaseSize`, so the budget is 8 points.

| Candidate | Class | Points | Row |
|-----------|-------|--------|-----|
| Operator directory for human-only actions | L | 4 | 10 |
| Cost limit on model calls | L | 4 | 10 |
| Denial rate limit | L | 4 | 15 |
| Security event retention | M | 2 | 15 |
| Go version pin in CI | S | 1 | 15 |
| Weekly mutation campaign | S | 1 | 15 |
| ESLint in the check | M | 2 | 16 |
| Resilience and security tests per worker | M | 2 | 16 |

Row 10 holds 8 points. The other items move to two new rows, 15 and 16, placed after row 10.

## Backlog

- No open entries.
