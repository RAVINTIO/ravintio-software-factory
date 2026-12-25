---
title: "Feature Brief - fix check sandbox"
summary: "The fix check runs in Linux namespaces with no network, an unprivileged user, and resource limits, and a runbook covers it."
status: "approved"
version: "0.13.0"
---
# Feature Brief - fix check sandbox

**Feature ID:** 0000011-fix-check-sandbox

## Business Goal

Brief section 10 asks the fixer to run in ephemeral sandboxes with restricted network access and resource limits. Today the check command of a fix runs as the worker's own user with full network access. A hostile test in the target repository could reach internal hosts, send data out, or exhaust the host. Operators and security reviewers carry this gap.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Check sandbox | As a security reviewer, I rely on a fix check that runs with no network and with resource limits, so a hostile test cannot reach out or exhaust the host | must-have | 1 |
| Unprivileged check user | As an operator, I rely on a check that never runs as root, so a worker started as root still confines the check | must-have | 1 |
| Sandbox in CI | As a maintainer, I rely on CI to run the sandbox tests, so a host that cannot sandbox fails the build | must-have | 1 |
| Sandbox runbook | As an operator, I rely on a runbook for the sandbox, so I can set up a host and read a sandbox failure | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| repository | component-pack | existing | `GitFixWorkspace.runCheck` runs the check through the sandbox, and `probeCheckSandbox` reports whether the host can sandbox |
| quality-gates | component-pack | existing | Tests that CI requires the sandbox |
| adapters, application, model-gateway | component-pack | existing | Docs drop stale row 8 deferrals (backlog 0000017) |

### Data Ownership

No data store changes.

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Sandbox | util-linux `setpriv`, `unshare`, and `prlimit` on Linux |
| Testing | Vitest 5, StrykerJS 10 |
| Build target | local |

## Scope Boundaries

### In Scope
- The check runs in new user, network, PID, IPC, and UTS namespaces. The network namespace holds no interface that is up.
- Limits on CPU seconds, processes, file size, and open files, with defaults and options. An address space limit is an option with no default.
- A worker that runs as root needs a `runAs` user and group. The check then runs as that user, and the clone belongs to it.
- The sandbox fails closed. A host that cannot start it gives a check error, and the finding stays InProgress.
- `probeCheckSandbox` runs a no-op check and reports `ready` or `unavailable` with the reason.
- CI turns off the AppArmor user namespace restriction and sets `REQUIRE_SANDBOX=1`.
- A runbook at `docs/runbooks/fix-check-sandbox.md`, with a docs manifest.
- Backlog 0000017: the stale row 8 deferrals in component docs.

### Out of Scope
- A container runtime such as Docker. It needs a daemon, and this host has none.
- A network allowlist for package installs. The check gets no network at all.
- A memory limit through cgroups. The worker runtime owns the cgroup.

### Deferred
- The worker runtime that calls `probeCheckSandbox` at start: row 14.
- The rest of the runbooks and the alert rules: row 15.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Sandbox overhead | Under 500 ms more than an unsandboxed `true` | Timed test run |
| Network | 0 connections succeed from the check, loopback included | Sandbox test |
| Mutation | domain 90 or more, application 80 or more | `pnpm mutate` |

## Scenario Paths

**Happy path:**
The fixer writes the test and runs the check. The check runs as an unprivileged user with no network, fails, and the fix passes the second check.

**First-run path:**
An operator runs `probeCheckSandbox` on a new host. It reports `ready`, or `unavailable` with the reason that the runbook explains.

**Error / sad path:**
A host refuses user namespaces. `runCheck` throws, `fixFinding` gives `error` at stage `workspace`, and the finding stays InProgress with the lease free. A test that forks without end hits the process limit.

**Cross-session continuity:**
A finding that a sandbox error left InProgress stays fixable. The next run on a fixed host finishes it.

## Acceptance Criteria

- AC-1: the check runs with no network route, as a non-root user, inside the process and file limits.
- AC-2: a worker that runs as root with no `runAs` gets a check error, and the check never starts.
- AC-3: CI runs the sandbox tests with `REQUIRE_SANDBOX=1`, and the runbook covers set-up and each failure.
