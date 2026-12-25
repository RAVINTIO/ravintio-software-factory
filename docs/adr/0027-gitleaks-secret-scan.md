---
title: "ADR 0027: Scan the repository history with gitleaks in pnpm check and CI, with no path allowlist"
summary: "pnpm check and CI run gitleaks v8.30.1 with its default rules over the whole history. No path allowlist exists, and test fixtures use test- values."
status: "proposed"
component: "quality-gates"
version: "0.9.0"
---
# ADR-0027 - Scan the repository history with gitleaks in pnpm check and CI, with no path allowlist

**Feature:** 0000009-hardening-and-runbooks
**Component:** quality-gates
**Decided by:** agent
**Date:** 2026-12-25T11:19:11Z

## Context

In feature 7, GitHub push protection refused a push over a fake token in a test. The check ran only at the push, so the fix needed the human. The human asked for a gitleaks-style scan in the local checks and CI. The north star asks for security boundaries in code and infrastructure.

## Decision

- `.gitleaks.toml` extends the default gitleaks rules and adds no allowlist.
- The root `secrets` script runs `gitleaks git` over the whole history. `pnpm check` runs it first.
- CI checks out the full history and installs gitleaks v8.30.1 with `go install` through the Go module proxy. The Go checksum database checks each module.
- Test fixtures use `test-` values such as `test-key`, which no default rule matches.
- A quality-gates test runs the real binary against scratch repositories. Its planted key comes from `randomBytes` at run time, so the test source holds no secret-like literal.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A path allowlist for test folders | No fixture rules | A real secret in a test passes | It hides the case the scan exists for |
| The gitleaks GitHub Action | Less CI code | It needs a licence key for an organisation | A credential would enter CI for a free tool |
| A release download with a checksum | No Go toolchain | This environment cannot reach the release pages to read the checksum | The module proxy gives a checked install |
| A scan of the working tree only | Faster | A secret added and then removed stays in history | The history goes to GitHub |

## Consequences

**Positive:**
- A secret fails `pnpm check` before any push, and CI fails again on each pull request to `main` and each push to it.

**Negative:**
- A developer needs gitleaks on `PATH` to run `pnpm check`. The README names the install command.
- A provider key with no default rule passes. `hasCredential` covers the kinds the product handles.
