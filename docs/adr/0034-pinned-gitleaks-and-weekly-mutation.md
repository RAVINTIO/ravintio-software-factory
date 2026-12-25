---
title: "ADR 0034: CI checks a pinned gitleaks archive and runs mutation each week"
summary: "CI downloads the gitleaks release archive and checks its SHA-256, with no Go toolchain. A scheduled workflow runs pnpm mutate weekly and on demand."
status: "proposed"
component: "quality-gates"
version: "0.11.0"
---
# ADR-0034 - CI checks a pinned gitleaks archive and runs mutation each week

**Feature:** 0000015-denial-limits-and-ci-pins
**Component:** quality-gates
**Decided by:** agent
**Date:** 2026-12-25T12:25:06Z

## Context

ADR-0027 installs gitleaks in CI with `go install`. The runner image sets the Go version, so the build tool floats. Feature 9 security report S-001 left this open. Brief section 12 asks for a complete scheduled mutation campaign at least weekly. `pnpm check` runs a full mutation run on each pull request, but nothing runs on a schedule.

## Decision

- CI downloads `gitleaks_8.30.1_linux_x64.tar.gz` from the release and checks it with `sha256sum -c` against a pinned value. The value matches the release checksums file.
- CI no longer runs Go.
- `.github/workflows/mutation.yml` runs `pnpm mutate` each Monday at 04:23 UTC and on `workflow_dispatch`, with `contents: read` and a 30-minute timeout.
- Each action in both files pins a commit SHA, as in `ci.yml` today.
- quality-gates tests read both files and check each rule.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Pin Go with `actions/setup-go` | Keeps `go install` | One more action to pin, and a build on each run | The archive check is shorter and pins the exact bytes |
| Pin the toolchain with `GOTOOLCHAIN` | One variable | Still builds from source on each run | Same as above |
| Make the pull request run incremental and the weekly run full | Faster pull requests | Needs a cached incremental file | The full run fits in the 10-minute job today |
| Mutate every component weekly | Wider coverage | The adapter and browser tests need PostgreSQL and Chromium in the mutant runs | Brief section 12 asks for mutation of workflow, policy, and dedup logic, which domain and application hold |

## Consequences

**Positive:**
- CI runs the exact gitleaks bytes that the release published.
- `main` gets a full mutation run each week, between merges too.

**Negative:**
- A gitleaks upgrade needs a new version and a new checksum together.
- GitHub reports a failed scheduled run only to the person who last changed the schedule.
