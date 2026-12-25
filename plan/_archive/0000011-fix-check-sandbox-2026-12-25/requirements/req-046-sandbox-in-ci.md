---
title: "Requirement: REQ-046 - sandbox-in-ci"
summary: "CI lifts the AppArmor user namespace restriction and sets REQUIRE_SANDBOX=1, so a host that cannot sandbox fails the build."
status: "active"
version: "0.13.0"
---
# Requirement: REQ-046 - sandbox-in-ci

**Feature:** 0000011-fix-check-sandbox
**Source:** US-045
**Priority:** must-have

## User Story

As a maintainer, I rely on CI to run the sandbox tests, so a host that cannot sandbox fails the build.

## Functional Requirements

- The `check` job of `.github/workflows/ci.yml` sets `REQUIRE_SANDBOX: "1"` beside `REQUIRE_GITLEAKS`.
- A step named `Allow user namespaces` runs before `pnpm check`. When `/proc/sys/kernel/apparmor_restrict_unprivileged_userns` exists, it runs `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`.
- `src/quality-gates/test/test-req-046-sandbox-in-ci.test.ts` reads the workflow.

## Acceptance Criteria

- [ ] AC-1: the job requires the sandbox
  - Given `.github/workflows/ci.yml`
  - When the test reads the `check` job
  - Then it finds `REQUIRE_SANDBOX: "1"`
- [ ] AC-2: the job allows user namespaces before the check
  - Given the same workflow
  - When the test reads the steps
  - Then the `Allow user namespaces` step sets the AppArmor key to 0 only when the key exists, and it comes before `pnpm check`
- [ ] AC-3: CI runs the sandbox cases
  - Given the pull request
  - When CI runs `pnpm check`
  - Then the REQ-044 and REQ-045 sandbox cases pass with no skip
