---
title: "Requirement: REQ-044 - check-sandbox"
summary: "The fix check runs in new Linux namespaces with no network and with resource limits, and a probe reports whether the host can sandbox."
status: "active"
version: "0.13.0"
---
# Requirement: REQ-044 - check-sandbox

**Feature:** 0000011-fix-check-sandbox
**Source:** US-043
**Priority:** must-have

## User Story

As a security reviewer, I rely on a fix check with no network and with resource limits, so a hostile test stays contained.

## Functional Requirements

- New file `src/repository/src/check-sandbox.ts`. The repository index exports `sandboxCommand`, `probeCheckSandbox`, `DEFAULT_CHECK_LIMITS`, and the types `CheckSandboxOptions`, `CheckLimits`, and `SandboxProbe`.
- `CheckLimits` holds `cpuSeconds`, `processes`, `fileSizeBytes`, `openFiles`, and `addressSpaceBytes`. The last one may be `undefined`.
- `CheckSandboxOptions.tools` may name the path of `unshare`, `prlimit`, and `setpriv`. Each defaults to its bare name on `PATH`.
- `DEFAULT_CHECK_LIMITS` is frozen: 256 processes, 104,857,600 file bytes, 1,024 open files, and no address space limit.
- `sandboxCommand(command, args, { timeoutMs, uid, options })` is pure and returns `{ file, args }`:
  - `cpuSeconds` defaults to `Math.ceil(timeoutMs / 1000)`, and is at least 1.
  - The list runs `unshare --user --map-root-user --mount --mount-proc --net --pid --fork --kill-child --ipc --uts --`, then the socket folder and `.git` covers, then `setpriv --inh-caps=-all --bounding-set=-all --no-new-privs --`.
  - Then it runs `prlimit --cpu=N --nproc=N --fsize=N --nofile=N`, and `--as=N` only when set, then `--`, the command, and its arguments.
  - Each argument passes as one list item. No shell runs.
  - A limit that is not a positive whole number throws `invalid check limit {name}`.
- `GitFixWorkspace.runCheck` runs `probeCheckSandbox` first. An `unavailable` probe throws `check sandbox unavailable: {reason}`, so a sandbox that cannot start never reads as a failed check.
- `runCheck` then runs the result of `sandboxCommand`. The timeout, the environment, and the output cut stay as before.
- `probeCheckSandbox(options)` runs `true` in the sandbox in a scratch folder and removes the folder. It returns `{ kind: "ready" }`, or `{ kind: "unavailable", reason }` with the exit code and the first 200 characters of output. A program that cannot start gives its error message instead.

`src/repository/test/test-req-044-check-sandbox.test.ts` tests the builder and the sandbox. A sandbox case fails when `REQUIRE_SANDBOX=1` and the probe reports `unavailable`. Otherwise it skips with the reason.

## Acceptance Criteria

- [ ] AC-1: the builder lists the namespaces and limits
  - Given a check of `pnpm test` with a 60,000 ms timeout and default options
  - When `sandboxCommand` builds the command
  - Then the list holds `unshare` with the five namespace flags, then `prlimit --cpu=60 --nproc=256 --fsize=104857600 --nofile=1024`, then `--`, `pnpm`, and `test`
  - But a `processes` limit of 0 throws `invalid check limit processes`
- [ ] AC-2: the check has no network and stays in its limits
  - Given a ready sandbox
  - When the check opens a TCP connection to `127.0.0.1` and to a public address, and forks 300 processes
  - Then both connections fail, and the forks stop at the process limit
- [ ] AC-3: the probe reports the host
  - Given a ready host, and options whose `unshare` path does not exist
  - When `probeCheckSandbox` runs
  - Then it returns `ready` on the host, and `unavailable` with a reason for the missing tool
