---
title: "Requirement: REQ-039 - ci-pins-and-campaign"
summary: "CI installs gitleaks from an archive that it checks against a pinned SHA-256, and a weekly workflow runs pnpm mutate."
status: "active"
version: "0.11.0"
---
# Requirement: REQ-039 - ci-pins-and-campaign

**Feature:** 0000015-denial-limits-and-ci-pins
**Source:** US-038
**Priority:** must-have

## User Story

As a maintainer, I rely on CI to check the gitleaks archive and run mutation weekly, so the gates stay sound.

## Functional Requirements

`.github/workflows/ci.yml` changes its gitleaks step:

- It sets `GITLEAKS_VERSION: "8.30.1"` and `GITLEAKS_SHA256` to `551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`.
- It downloads `gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz` from the `gitleaks/gitleaks` release for `v${GITLEAKS_VERSION}` into `$RUNNER_TEMP`.
- It runs `sha256sum -c` against the pinned value before it extracts the binary. A mismatch fails the step.
- It adds the folder of the binary to `$GITHUB_PATH`. The step runs before `pnpm install`.
- The file holds no `go install`.

`.github/workflows/mutation.yml` is new:

- `on` holds a `schedule` with one weekly `cron` line and `workflow_dispatch`.
- `permissions` holds `contents: read` only.
- One job runs on `ubuntu-latest` with `timeout-minutes: 30`.
- It checks out with `persist-credentials: false`, sets up pnpm and Node 26 with the same pinned actions as `ci.yml`, and runs `pnpm install --frozen-lockfile` and `pnpm mutate`.
- Every `uses:` line in both files pins a 40-character commit SHA.

`src/quality-gates/test/test-req-039-ci-pins.test.ts` reads both files and checks each rule above. The `req-033` CI test changes its install check to the archive download.

## Acceptance Criteria

- [ ] AC-1: CI checks the gitleaks archive
  - Given `ci.yml`
  - When the test reads it
  - Then it finds the pinned version and SHA-256, a `sha256sum -c` before the extract, the `GITHUB_PATH` line before `pnpm install`, and no `go install`
- [ ] AC-2: the campaign runs weekly and on demand
  - Given `mutation.yml`
  - When the test reads it
  - Then it finds one weekly `cron` line, `workflow_dispatch`, `contents: read`, a 30-minute timeout, and `pnpm mutate`
- [ ] AC-3: every action names a commit
  - Given both workflow files
  - When the test reads each `uses:` line
  - Then each names a 40-character commit SHA
