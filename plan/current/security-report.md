# Security Report - Fixer and pull request

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000007-fixer-pull-request
**Version:** 0.7.0

> It is advisory. The review makes no code changes.

## Summary

**Overall Risk Assessment:** medium
**Components Reviewed:** domain, application, test-support, repository
**Review Scope:** code review, dependency audit, and threat model

No critical or high finding is open. S-001 holds the largest gap. No worker wires `GitFixWorkspaceFactory` yet, so no model-written code runs outside the tests today. Roadmap row 9 must add a sandbox before a worker runs the fixer.

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | medium | sandbox | repository | `runCheck` in `git-workspace.ts` runs the target repository's check command, and the model-written test, as the worker user. Its environment holds only `PATH`, `HOME` set to the clone, and `CI`. A `SIGKILL` timeout bounds it. It still has network access and can read files the worker user can read | Run the check in a container or namespace with no network and no worker files before any worker wires the adapter. Roadmap row 9 holds this | accepted |
| S-002 | low | path-traversal | repository | `read` and `write` resolve each path, follow its links with `realpath`, and refuse a path outside the clone or inside `.git/`. Tests write `../x`, `.git/hooks/pre-commit`, and a path through a link to another folder | None | mitigated |
| S-003 | low | path-traversal | domain | `checkChangeSet` in `fix-policy.ts` refuses absolute, backslash, `.`, and `..` paths before any write. It also refuses `.git/`, `.github/`, package manifests, lock files, and `.env` files | None | mitigated |
| S-004 | low | injection | repository | Every git and check call runs through `execFile` with an argument list and no shell. `prepare` passes `--` before the remote URL, so a URL that starts with `-` cannot become an option. A test passes `$HOME;echo` as a literal argument | None | mitigated |
| S-005 | low | injection | domain | `renderPullRequest` runs `redactText` on each model text and breaks each `@` with a zero-width space. Paths and the check command come from the policy-checked change and the trusted command. The verification run found a fake `ghp_` key in the body. `redactText` now removes GitHub, Anthropic, OpenAI, AWS, and Slack key formats | None | mitigated |
| S-006 | low | credentials | repository | The caller passes the host token to `GitHubPullRequestHost`. A failed call throws with the method and the status only, never the body. A test checks a 422 | None | mitigated |
| S-007 | low | auth | repository | The host calls only `GET` and `POST` on `/repos/{owner}/{repo}/pulls`. No code merges, approves, or deletes a branch. `commitAndPush` force-pushes only the `fix/{findingId}` branch | Give the worker token only pull request and contents rights on the target repository. Roadmap row 9 names the scope in the runbook | accepted |
| S-008 | low | data-exposure | repository | `GitHubPullRequestHost` reads `number` and `html_url` from the reply with no shape check. A bad host reply can put a wrong URL in the evidence reference | Treat the configured host as trusted. Add a shape check when row 9 hardens adapters | accepted |
| S-010 | low | data-exposure | adapters | `model_calls.output` keeps the accepted model output as it arrived (`postgres-model-call-store.ts`). A secret that the model repeats stays in that table, as the verification run showed | Redact the output before the record when row 9 hardens redaction | accepted |
| S-011 | low | denial-of-service | domain | The email pattern in `redaction.ts` ran in quadratic time. A 60,000-character run of address characters took 2.8 s, and the clean-clone suite timed out on it. A lookbehind anchor now starts a match only at a run start, and 60,000 characters take 6 ms. A test bounds it | None | mitigated |
| S-009 | informational | auth | application | `fixFinding` runs only with the `fixer` role. The model call goes through `callModel`, so the prompt role list and the output schema apply | None | mitigated |

## Dependency Audit

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| No new package | - | none, `pnpm audit` reports 0 | none | none |

The repository component uses `node:child_process`, `node:fs`, and the global `fetch` only. It needs the `git` program on `PATH`.

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| R-015 model-written test code reads secrets or calls out | A proposal whose test reads files or opens a socket | repository | low until a worker wires it | high | A reduced environment, a temporary clone, and a timeout | S-001, row 9 sandbox |
| R-016 a proposal writes outside the repository or changes CI | A path such as `../etc/passwd` or `.github/workflows/ci.yml` | domain, repository | medium | high | `checkChangeSet` and the workspace path check, both tested | none |
| R-017 model text pings people or leaks a secret | An `@` mention or a token in the diagnosis | domain | medium | medium | Redaction and broken mentions in `renderPullRequest` | Unknown secret formats, as for S-005 of feature 6 |
| R-018 a retry opens a second pull request | A crash between push and open | application | low | medium | One branch per finding and the host check first | none |
| R-019 a flaky check fakes the proof | A test that passes at random | application, domain | medium | medium | The proof needs a fail, then a pass. A timeout never counts | A repeat run waits for row 9 |
| R-020 the host token holds more rights than needed | A broad token | repository | medium | high | Only the two pulls endpoints | S-007, runbook in row 9 |

## Recommendations

1. Add a sandbox with no network and no worker files for `runCheck` in roadmap row 9, before any worker wires the fixer (S-001).
2. Name the host token scope in the runbook of roadmap row 9 (S-007).
3. A human reviews and merges every fixer pull request. The fixer never merges.
