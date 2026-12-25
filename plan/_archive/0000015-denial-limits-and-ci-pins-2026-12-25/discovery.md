---
title: "Discovery - 0000015-denial-limits-and-ci-pins"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000015-denial-limits-and-ci-pins

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000010-operator-identity-and-cost-limits-2026-12-25/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main 75971aa after PR #10 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.10.0`. Next minor: `0.11.0`.
- Prior features: rows 1 to 10 shipped the workflow core, discovery, triage, the model gateway, the fixer, worker controls, hardening, and operator identity.
- Constraining ADRs:
  - ADR-0028: checkpoint pruning accepts only the `human` role.
  - ADR-0029: security events land in an additive PostgreSQL table as jsonb.
  - ADR-0030: human-only actions also need an id from the operator directory.
  - ADR-0027: gitleaks runs in `pnpm check` and in CI.
- `recordSecurityEvent` in `telemetry.ts` stores every security event it gets. Feature 9 security report S-005 left the growth of `security_events` open.
- A hostile page can raise one `blocked-request` event for each request it makes. No limit bounds that count.
- `security_events.kind` has a check constraint over five values. A new kind needs the constraint replaced with a wider one.
- `ci.yml` installs gitleaks with `go install`. The runner's Go version floats with the image. Feature 9 security report S-001 left this open.
- The gitleaks release `v8.30.1` publishes a checksums file. Its `linux_x64` archive matches the published SHA-256.
- `pnpm check` runs a full StrykerJS run of domain and application on every pull request. No scheduled run exists. Brief section 12 asks for a complete scheduled campaign at least weekly.
- No repo instructions exist under `ravintio-overrides/instructions/`.

## Release sizing

`product.yml` sets no `releaseSize`, so the budget is 8 points.

| Candidate | Class | Points | Row |
|-----------|-------|--------|-----|
| Denial record limit | L | 4 | 11 |
| Security event retention | M | 2 | 11 |
| Pinned gitleaks binary in CI | S | 1 | 11 |
| Weekly mutation campaign | S | 1 | 11 |

Row 11 holds 8 points.

## Backlog

- No open entries.
