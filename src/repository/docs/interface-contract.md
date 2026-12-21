# Repository - interface contract

Import from `@ravintio/repository`.

| Export | Contract |
|--------|----------|
| `GitFixWorkspaceFactory({ workRoot? })` | Implements `FixWorkspaceFactory`. `prepare` runs a shallow clone of the base branch into a new folder under `workRoot` |
| `GitHubPullRequestHost({ owner, repo, token, baseURL? })` | Implements `PullRequestHost`. It calls only `GET` and `POST` on `/repos/{owner}/{repo}/pulls` |

The workspace follows these rules:

- `read` and `write` reject a path outside the clone or inside `.git/`. They also reject a path that leaves the clone through a symbolic link. A missing file reads as `undefined`.
- `runCheck` runs the check command with an environment of `PATH`, `HOME` set to the clone, and `CI=1` only. A timeout stops the process with `SIGKILL` and gives `timedOut: true`. Output keeps its first 20,000 characters.
- `commitAndPush` creates or resets the branch at the clone's head, adds only the written paths, commits as `ravintio-fixer`, and force-pushes that branch (ADR-0023).
- `dispose` removes the clone. A second call does nothing.

The host sends `Authorization: Bearer`, `Accept: application/vnd.github+json`, and `X-GitHub-Api-Version: 2022-11-28`. A failed call throws with the method and the status only. The caller passes the token from its own environment.
