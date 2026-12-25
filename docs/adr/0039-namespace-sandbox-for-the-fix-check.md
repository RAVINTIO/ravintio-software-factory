---
title: "ADR 0039: Namespace sandbox for the fix check"
summary: "The fix check runs through unshare and prlimit in new Linux namespaces with no network and with resource limits, and fails closed."
status: "accepted"
component: "repository"
version: "0.13.0"
---
# ADR-0039 - Namespace sandbox for the fix check

**Feature:** 0000011-fix-check-sandbox
**Component:** repository
**Decided by:** agent
**Date:** 2026-12-25T13:42:47Z

## Context

The fix check runs test code from the target repository. Brief section 10 asks for ephemeral sandboxes with restricted network access and resource limits. Before this feature, the check ran as the worker's user with full network access. This host has util-linux and the Docker client with no daemon.

## Decision

- `runCheck` wraps the check in `unshare --user --map-root-user --mount --mount-proc --net --pid --fork --kill-child --ipc --uts`.
- Inside the namespaces, an empty tmpfs covers `/tmp`, `/var/tmp`, `/run`, and `/dev/shm`. A network namespace leaves a Unix socket with a file path open, so the cover keeps the check away from local services. A bind mount then puts the clone back at its own path.
- An empty tmpfs with mode 000 covers `.git`. Then `setpriv --inh-caps=-all --bounding-set=-all --no-new-privs` drops every capability, so the check cannot read `.git`, write a hook, or unmount the cover.
- `commitAndPush` writes each recorded file again before the commit, so a check cannot change what the branch holds.
- Inside the sandbox, `prlimit` sets CPU seconds, processes, file size, and open files. An address space limit is an option with no default.
- The network namespace has no interface up, so the check reaches no address.
- The PID namespace ends every child when the timeout stops the check.
- The sandbox fails closed. A host that cannot start it gives a check error, and no option skips it.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A Docker container with no network | Own file system and a memory limit | Needs a daemon with root power, and this host has none | The worker would need the daemon socket, which grants root |
| bubblewrap or nsjail | A read-only host view | A new system package on each host | util-linux ships everywhere and covers the network and limits |
| An allowlisted network through a proxy | Package installs work | A proxy is a new service, and the check could still send data out | No network is the strictest form of restricted |
| A default address space limit | Bounds memory | 4 GiB stopped Node WebAssembly in a trial | The worker runtime owns a cgroup memory limit |

## Consequences

**Positive:**
- A hostile test cannot open a connection, and a fork loop stops at the process limit.

**Negative:**
- A check that installs packages fails. The runbook names an offline store.
- The check can read world-readable host files. A dedicated host limits what it sees.
