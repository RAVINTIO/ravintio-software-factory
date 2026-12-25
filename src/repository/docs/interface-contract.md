# Repository - interface contract

Import from `@ravintio/repository`.

| Export | Contract |
|--------|----------|
| `GitFixWorkspaceFactory({ workRoot?, sandbox? })` | Implements `FixWorkspaceFactory`. `prepare` runs a shallow clone of the base branch into a new folder under `workRoot`. `sandbox` holds the `CheckSandboxOptions` of each check |
| `sandboxCommand(command, args, { timeoutMs, uid, options })` | Pure. Returns `{ file, args }` that run the check in its own namespaces and inside its limits (ADR-0039) |
| `probeCheckSandbox(options)` | Runs `true` in the sandbox and returns `{ kind: "ready" }` or `{ kind: "unavailable", reason }` |
| `DEFAULT_CHECK_LIMITS`, `ROOT_REFUSAL` | The frozen default limits, and the text of the root refusal |
| `GitHubPullRequestHost({ owner, repo, token, baseURL? })` | Implements `PullRequestHost`. It calls only `GET` and `POST` on `/repos/{owner}/{repo}/pulls` |

The workspace follows these rules:

- `read` and `write` reject a path outside the clone or inside `.git/`. They also reject a path that leaves the clone through a symbolic link. A missing file reads as `undefined`.
- `runCheck` probes the sandbox first, and an unavailable probe throws `check sandbox unavailable: {reason}`. It then runs the check command in the sandbox, with an environment of `PATH`, `HOME` set to the clone, and `CI=1` only. A timeout stops the process with `SIGKILL` and gives `timedOut: true`. Output keeps its first 20,000 characters.
- The sandbox runs `unshare` with user, mount, network, PID, IPC, and UTS namespaces. Empty tmpfs mounts cover `/tmp`, `/var/tmp`, `/run`, `/dev/shm`, and `.git`, and a bind mount keeps the clone at its path. The check holds no capability. Then it runs `prlimit` with the CPU, process, file size, and open file limits. A root worker first drops to `runAs` through `setpriv`, and gives the clone to that user before each check (ADR-0040). A root worker with no `runAs` throws `check sandbox refuses to run as root without runAs`.
- Each git command passes `-c safe.directory={clone}`.
- `commitAndPush` first writes each recorded file again, after it removes what the check left at that path. A check cannot change what the branch holds.
- `commitAndPush` creates or resets the branch at the clone's head, adds only the written paths, commits as `ravintio-fixer`, and force-pushes that branch (ADR-0023).
- `dispose` removes the clone. A second call does nothing.

The host sends `Authorization: Bearer`, `Accept: application/vnd.github+json`, and `X-GitHub-Api-Version: 2022-11-28`. A failed call throws with the method and the status only. The caller passes the token from its own environment.
