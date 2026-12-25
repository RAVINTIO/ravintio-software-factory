---
title: "Requirement: REQ-033 - secret-scan"
summary: "gitleaks scans the repository history in pnpm check and CI, and a test proves that the configuration catches a planted key."
status: "active"
version: "0.9.0"
---
# Requirement: REQ-033 - secret-scan

**Feature:** 0000009-hardening-and-runbooks
**Source:** US-029
**Priority:** must-have

## User Story

As a maintainer, I run a secret scan in every local check and CI run, so that no credential reaches a commit on GitHub.

## Functional Requirements

- `.gitleaks.toml` at the repository root holds `[extend]` with `useDefault = true`. It holds no allowlist.
- The root `package.json` gains `"secrets": "gitleaks git --no-banner --redact --config .gitleaks.toml"`. The `check` script runs `pnpm secrets` first.
- `.github/workflows/ci.yml` changes in the `check` job:
  - The checkout sets `fetch-depth: 0`.
  - A step before `pnpm install` runs `go install github.com/zricethezav/gitleaks/v8@v8.30.1` and adds `$(go env GOPATH)/bin` to `GITHUB_PATH`.
  - The job sets `REQUIRE_GITLEAKS: "1"`.
- A new component `src/quality-gates/` holds `package.json`, `vitest.config.ts`, `component.yml`, docs, and `test/test-req-033-secret-scan.test.ts`.
- The test finds gitleaks on `PATH`. If gitleaks is absent, the test skips, unless `REQUIRE_GITLEAKS=1`, which makes it fail.
- Each case makes a scratch git repository in a temporary folder, commits one file, and runs `gitleaks git` with the repository's `.gitleaks.toml`. The folder goes after each case.
- The planted value comes from `randomBytes` at run time. The test source holds no secret-like literal.

## Acceptance Criteria

- [ ] AC-1: a planted key fails the scan
  - Given a scratch repository with a committed `config.js` that sets `api_key` to a random 32-character base62 value
  - When gitleaks scans it with the repository configuration
  - Then it exits 1 and reports the rule `generic-api-key`
- [ ] AC-2: clean text and test fixtures pass
  - Given a scratch repository with no secret, and one that sets `apiKey` to `test-key` and `token` to `test-token`
  - When gitleaks scans each
  - Then each exits 0
- [ ] AC-3: the check and CI run the scan
  - Given the root `package.json` and `ci.yml`
  - When the test reads them
  - Then `check` starts with `pnpm secrets`, and CI installs gitleaks v8.30.1 with a full-history checkout and `REQUIRE_GITLEAKS`

## Non-Functional Requirements

| NFR | Target |
|-----|--------|
| NFR-046 | The scan of the repository history exits 0 in a clean clone |

## Out of Scope

- A pre-commit hook. The pack owns the git hooks.
- A path allowlist. A real secret in a test file must still fail the scan (ADR-0027).
