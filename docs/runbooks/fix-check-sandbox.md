# Fix check sandbox

The fixer runs each check command of a fix inside a sandbox (ADR-0039). The check gets its own Linux namespaces with no network, and it runs inside resource limits. A worker that runs as root gives the check to an unprivileged user (ADR-0040). The sandbox fails closed. A host that cannot start it gets a check error, and the finding stays InProgress with its lease free.

## Set-up

1. Use a Linux host with util-linux on `PATH`. The sandbox runs `unshare`, `prlimit`, and, for a root worker, `setpriv`.
2. Allow unprivileged user namespaces. On Ubuntu 24.04 and later, run `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`. Keep the setting in a file under `/etc/sysctl.d/`.
3. Run the worker on a dedicated host or virtual machine. The check can read world-readable host files. It can also reach a Unix socket outside `/tmp`, `/var/tmp`, `/run`, and `/dev/shm`, because the sandbox covers only those folders.
4. Prefer a worker that runs as a non-root user. If the worker must run as root, create a dedicated user and group for checks. Pass their ids as `runAs` in the sandbox options of `GitFixWorkspaceFactory`.
5. Keep `workRoot` in a folder that the check user can pass through, such as `/tmp`.
6. Install the dependencies of the target repository before the check runs. The check has no network, so a package install fails. Point the package manager at an offline store, or keep the dependencies in the repository image.

## Probe

Run `probeCheckSandbox(options)` from `@ravintio/repository` with the options that the worker uses. It runs `true` in the sandbox in a scratch folder.

- `{ kind: "ready" }`: the host can sandbox a check.
- `{ kind: "unavailable", reason }`: the reason holds the error text, or the exit code and the first 200 characters of output. Find the text under Failures.

## Failures

`runCheck` validates the options first. For a bad option, it throws the option error with no prefix. Then `runCheck` probes the sandbox. If the probe fails, `runCheck` throws `check sandbox unavailable: {reason}`, and the check never starts. That error reaches `fixFinding` as `error` at stage `workspace`. The finding stays InProgress, so a later run can finish it after the operator fixes the host.

Rows that start with "A check exit" come from the check itself. The fixer reads them as a failed check.

| Text | Cause | Fix |
|------|-------|-----|
| `check sandbox refuses to run as root without runAs` | The worker runs as root and the options hold no `runAs` | Add `runAs`, or run the worker as a non-root user |
| `invalid runAs uid` or `invalid runAs gid` | `runAs` holds 0, a negative number, or a fraction | Use the ids of the dedicated check user |
| `invalid check limit {name}` | A limit is 0, negative, or a fraction | Use a positive whole number |
| `spawn unshare ENOENT`, the same for `setpriv`, or `exit 127` with `failed to execute` and a tool name | A sandbox tool is not on `PATH` | Install util-linux, or set the tool path in `tools` |
| `exit 125` | The sandbox could not mount its empty folders or the clone | Check that the host allows mounts in a user namespace, then run the probe |
| `exit 1: unshare: write failed /proc/self/uid_map` or `Operation not permitted` | The host refuses unprivileged user namespaces | Apply set-up step 2 |
| A check exit 127 with `failed to execute {program}` | The check program is missing, or the check user cannot reach it | Install the program in a folder that any user can pass through |
| A check exit with `Cannot fork` or `Resource temporarily unavailable` | The check hit the process limit | Raise `processes`, or fix the test that forks |
| A check exit with `File size limit exceeded` | The check wrote a file over `fileSizeBytes` | Raise `fileSizeBytes`, or fix the test |
| A check exit with `ENETUNREACH`, `EAI_AGAIN`, or `getaddrinfo` | The check tried to use the network | Apply set-up step 6 |
| A check exit 1 with `unshare: sigprocmask unblock failed` | The check used up its CPU seconds | Raise `cpuSeconds` or the timeout, or fix the busy test |
| `timedOut: true` | The check ran past `checkTimeoutMs` | Raise the timeout, or fix the slow test |

## Limits

| Limit | Default | Option |
|-------|---------|--------|
| CPU seconds | The check timeout, rounded up to whole seconds | `limits.cpuSeconds` |
| Processes for the check user | 256 | `limits.processes` |
| Largest file | 104,857,600 bytes | `limits.fileSizeBytes` |
| Open files | 1,024 | `limits.openFiles` |
| Address space | None | `limits.addressSpaceBytes` |

The process limit counts every process of the check user, so a busy shared user hits it early. An address space limit of 4 GiB stops Node, because WebAssembly reserves more virtual memory. Leave it unset, and give the worker a memory limit through its cgroup.
