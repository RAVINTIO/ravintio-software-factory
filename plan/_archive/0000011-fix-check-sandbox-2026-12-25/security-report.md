# Security Report - fix check sandbox

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000011-fix-check-sandbox
**Version:** 0.13.0

> The review is advisory. Each fix below came from a finding and has its own test.

## Summary

**Overall Risk Assessment:** medium
**Components Reviewed:** repository, quality-gates (CI workflow)
**Review Scope:** code review, dependency audit, threat model

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | high | injection | repository | `src/repository/src/check-sandbox.ts`: the check could write `.git/hooks/pre-commit`. A root worker then ran it on the host at `commitAndPush` | Cover `.git` with an empty tmpfs, drop every capability, and keep `.git` with the worker | mitigated |
| S-002 | high | data-exposure | repository | `src/repository/src/check-sandbox.ts`: a network namespace leaves a Unix socket with a file path open. The check connected to the local PostgreSQL socket under `/var/tmp` | Cover `/tmp`, `/var/tmp`, `/run`, and `/dev/shm` with empty tmpfs mounts | mitigated |
| S-003 | medium | injection | repository | `src/repository/src/git-workspace.ts` `commitAndPush`: the check could rewrite a fixed file after the policy check, or swap it for a link | Write each recorded file again with `O_EXCL` after a remove, and check the parent folder | mitigated |
| S-004 | medium | data-exposure | repository | The check can read world-readable host files, and a Unix socket outside the four covered folders | Run the worker on a dedicated host, as the runbook asks. A read-only host view is out of scope | accepted |
| S-005 | low | config | repository | `src/repository/src/git-workspace.ts` `git()`: `-c safe.directory={clone}` lets a root worker run git in a clone that another user owns | The flag names one clone only, and the check cannot change `.git` | accepted |
| S-006 | low | config | quality-gates | `.github/workflows/ci.yml`: the step `Allow user namespaces` runs `sudo sysctl` on the hosted runner | The runner is ephemeral, and the step changes one setting | accepted |
| S-007 | informational | injection | repository | `sandboxCommand` passes the check command and arguments to `execFile` with no shell. The `sh -c` step takes them as positional arguments, never as script text | None | mitigated |

## Dependency Audit

| Package | Current Version | Known CVEs | Severity | Action Required |
|---------|----------------|------------|----------|----------------|
| All packages | lockfile | none (`pnpm audit`, 2026-12-25) | none | none |
| util-linux `unshare`, `prlimit`, `setpriv`, `mount` | host package | not tracked by `pnpm audit` | n/a | The runbook names the package. The probe fails closed if one is missing |

## Threat Model

| Threat | Attack Vector | Affected Component | Likelihood | Impact | Existing Mitigation | Gap |
|--------|--------------|-------------------|------------|--------|--------------------|----|
| A hostile check calls home or pulls a payload | Test code in the target repository | repository | high | high | A network namespace with no interface. Tests connect to loopback and a public address | none |
| A hostile check runs code as the worker | A `.git` hook or config | repository | medium | high | The `.git` cover, the capability drop, and `.git` owned by the worker | none |
| A hostile check reaches a local service | A Unix socket with a file path | repository | medium | high | The socket folder covers | Sockets in other folders. See S-004 |
| A hostile check exhausts the host | A fork loop, a large file, or CPU | repository | medium | medium | `prlimit` and the PID namespace | No memory limit. A cgroup is out of scope |
| A hostile check runs as root | A root worker | repository | low | high | `ROOT_REFUSAL` and `runAs` through `setpriv` | none |
| A sandbox failure ships an unchecked fix | A missing tool or a refused namespace | repository | medium | high | The probe runs first and throws, so the finding stays InProgress | none |

## Risk register cross-check

| Risk | Status in code |
|------|----------------|
| R-060 network installs fail | open. The runbook names an offline store |
| R-061 process limit counts the whole user | open. The limit is an option |
| R-062 world-readable host files | open. S-004 |
| R-063 a host restricts user namespaces | mitigated. The probe names the reason |
| R-064 a wrong `runAs` | mitigated. `runAs` must be a positive id |
| R-065 owner change cost | open. Non-root workers skip it |
| R-066 Unix sockets | mitigated. S-002 |
| R-067 `.git` hooks and rewrites | mitigated. S-001 and S-003 |

## Recommendations

1. Run the worker on a dedicated host or virtual machine with no local services, as S-004 and the runbook set out.
2. Add a cgroup memory limit when the worker runtime of roadmap row 14 owns the process.
