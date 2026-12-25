---
title: "Discovery - 0000011-fix-check-sandbox"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000011-fix-check-sandbox

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000016-lint-and-resilience-tests-2026-12-25/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main 55adbc8 after PR #12 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.12.0`. Next minor: `0.13.0`.
- Prior features: rows 1 to 12 shipped the workflow core, discovery, triage, the model gateway, and the fixer. Later rows added worker controls, hardening, operator identity, denial limits, lint, and resilience tests.
- Constraining ADRs:
  - ADR-0021: the fixer works in a temporary clone and runs the check with an argument list and no shell.
  - ADR-0036: a transient failure keeps a fix InProgress.
  - ADR-0037: the fault and hostile-input fixtures.
- `GitFixWorkspace.runCheck` runs the check as the worker's own user. It passes only `PATH`, `HOME`, and `CI`, and stops the check at its timeout. The check keeps full network access and no resource limit.
- A `runCheck` error gives `error` at stage `workspace`. The lease goes free, and the finding stays InProgress.
- Brief section 10 asks for ephemeral sandboxes with restricted network access, and for resource limits on runtime.
- This host has `unshare`, `setpriv`, and `prlimit` from util-linux, and the Docker client with no daemon.
- A trial run on this host started `sh` through `setpriv`, `unshare`, and `prlimit` as user 65534. The check had no route to any address, loopback included. A process cap stopped a loop of 200 forks, and a write to `/etc` failed.
- In the same trial, a 4 GiB address space limit stopped Node, because WebAssembly reserves more virtual memory.
- The CI runner image is `ubuntu-latest`. Ubuntu 24.04 can restrict unprivileged user namespaces through AppArmor.
- `src/repository/docs/scope.md` and `tech-debt.md` defer the sandbox to row 13.
- No runbook exists. Row 15 writes the rest.
- No repo instructions exist under `ravintio-overrides/instructions/`.

## Release sizing

`product.yml` sets no `releaseSize`, so the budget is 8 points.

| Candidate | Class | Points | Row |
|-----------|-------|--------|-----|
| Namespace sandbox with resource limits for the check | M | 2 | 13 |
| An unprivileged user for a worker that runs as root | M | 2 | 13 |
| CI runs the sandbox tests, with a sandbox probe | S | 1 | 13 |
| Sandbox runbook and a docs manifest for runbooks | S | 1 | 13 |
| Stale row 8 deferrals, backlog 0000017 | S | 1 | 13 |
| Triage decision gaps and redacted flags, backlog 0000018 | M | 2 | 16 |

Row 13 holds 7 points.

## Backlog

- 0000017: stale row 8 deferrals. Pulled in, because the run edits the same component docs.
- 0000018: triage decision gaps and redacted flags. Left for row 16, which reruns triage.
