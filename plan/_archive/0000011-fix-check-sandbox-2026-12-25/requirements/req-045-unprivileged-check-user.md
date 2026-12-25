---
title: "Requirement: REQ-045 - unprivileged-check-user"
summary: "A root worker runs the check as its runAs user through setpriv, and refuses the check with no runAs."
status: "active"
version: "0.13.0"
---
# Requirement: REQ-045 - unprivileged-check-user

**Feature:** 0000011-fix-check-sandbox
**Source:** US-044
**Priority:** must-have

## User Story

As an operator, I rely on a check that never runs as root, so a worker started as root still confines the check.

## Functional Requirements

- `CheckSandboxOptions.runAs` is `{ uid, gid }`, each a positive whole number.
- With `uid` 0 and a `runAs`, `sandboxCommand` starts with `setpriv --reuid={uid} --regid={gid} --clear-groups --inh-caps=-all --`, then the `unshare` list.
- With `uid` 0 and no `runAs`, `sandboxCommand` throws `check sandbox refuses to run as root without runAs`.
- With a non-root `uid`, `sandboxCommand` ignores `runAs` and starts with `unshare`.
- `GitFixWorkspaceFactoryOptions` gains `sandbox?: CheckSandboxOptions`. `runCheck` passes `process.getuid()`.
- With `runAs` and a root worker, `runCheck` gives every file and folder of the clone to that user and group before each check.
- Each git command of the workspace passes `-c safe.directory={clone}`, so git accepts a clone that another user owns.

`src/repository/test/test-req-045-unprivileged-check-user.test.ts` tests the builder, and the workspace on a root host.

## Acceptance Criteria

- [ ] AC-1: a root worker drops to runAs
  - Given `uid` 0 and `runAs` of 65534 and 65534
  - When `sandboxCommand` builds the command
  - Then the list starts with `setpriv --reuid=65534 --regid=65534 --clear-groups --inh-caps=-all --`, then `unshare`
- [ ] AC-2: a root worker with no runAs gets no check
  - Given `uid` 0 and no `runAs`
  - When `runCheck` runs
  - Then it throws `check sandbox refuses to run as root without runAs`, and the check command never starts
- [ ] AC-3: the check runs as runAs and the push still works
  - Given a root host, a ready sandbox, and `runAs` of 65534
  - When the check prints its user id and writes a file, and the workspace then commits and pushes
  - Then the check prints 65534, the write succeeds, and the remote branch holds the written path
