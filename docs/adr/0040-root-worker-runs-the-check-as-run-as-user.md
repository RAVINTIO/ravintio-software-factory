---
title: "ADR 0040: A root worker runs the check as its run-as user"
summary: "A worker that runs as root needs a runAs user, drops to it through setpriv for each check, and gives the clone to that user."
status: "proposed"
component: "repository"
version: "0.13.0"
---
# ADR-0040 - A root worker runs the check as its run-as user

**Feature:** 0000011-fix-check-sandbox
**Component:** repository
**Decided by:** agent
**Date:** 2026-12-25T13:42:47Z

## Context

A user namespace maps the worker's own user into the sandbox. For a root worker, that map keeps host root as the file owner, so the check could write root-owned host files. Containers and CI hosts often start processes as root.

## Decision

- `CheckSandboxOptions.runAs` holds a positive user and group id.
- A root worker with `runAs` runs `setpriv --reuid --regid --clear-groups --inh-caps=-all` before `unshare`.
- A root worker with no `runAs` refuses the check with `check sandbox refuses to run as root without runAs`.
- On a root worker, the workspace gives every path of the clone except the top-level `.git` to `runAs` before each check. Each git command in the clone passes `-c safe.directory={clone}`.
- A non-root worker ignores `runAs`.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Refuse every root worker | No owner change | Many hosts start the worker as root | `runAs` keeps those hosts usable |
| Drop to user 65534 with no option | No set-up | A shared nobody user mixes with other services | The operator picks a dedicated user |
| Give the clone back to root after each check | git needs no `safe.directory` | Two owner changes for each check | One change and `safe.directory` cost less |

## Consequences

**Positive:**
- No check runs as host root.

**Negative:**
- Each check on a root worker walks the clone to change its owner.
