# Verification Report - 0000011-fix-check-sandbox

## What ran

- A scratch script outside the repository, run as root on this host. It imported the source of application, test-support, repository, and domain.
- The script built a local bare repository with a hostile check, `check.cjs`. The check connects to a local HTTP server on `127.0.0.1` and to a public address. It spawns 400 `sleep` processes, prints its user id and environment keys, and passes only once the fix is in.
- `fixFinding` ran with `fakeDependencies`, a scripted model proposal, and the real `GitFixWorkspaceFactory`. One run used `runAs` 65534, and one used no `runAs`.
- A second scratch script ran a shell loop of 300 forks through `runCheck`.
- A third scratch script ran a hostile check through `runCheck` and `commitAndPush`. The check tried to plant a `.git` hook, read `.git/config`, and unmount `.git`. It also swapped the fixed file for a link to `/etc/hostname`.
- A timing loop ran `true` 10 times with and without the sandbox.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm check` with `REQUIRE_SANDBOX=1`, `REQUIRE_DATABASE=1`, and `REQUIRE_GITLEAKS=1`.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1 no network route | Hostile check through `runCheck` | verified | Inside the sandbox, loopback and the public address both gave `ENETUNREACH`. The same check outside the sandbox connected to both |
| Brief AC-1 a non-root user | Hostile check and the REQ-045 owner test | verified | Files that the check wrote belong to host user 65534. Inside its namespace the check sees user id 0 with no capability. It saw only `PATH`, `HOME`, and `CI`. Outside the sandbox it saw the full environment |
| Unix sockets | REQ-044 socket test and a manual connect | verified | Inside the sandbox, a connect to a socket under `/tmp` and to the local PostgreSQL socket under `/var/tmp` gave `ENOENT`. Before the cover, the PostgreSQL connect succeeded |
| `.git` and the pushed files | Hostile `.git` check | verified | Every `.git` attempt failed with `Permission denied`, and no hook ran on the host. The branch held the fixed text as a regular file, mode `100644`, not the link |
| Brief AC-1 the process limit | Fork loop through `runCheck` | verified | The loop stopped with `sh: 0: Cannot fork` and exit 2. It never printed `started 300` |
| Brief AC-1 the fix still lands | `fixFinding` with `runAs` | verified | The run gave `pr-open`. The finding read PrOpen, the branch held the fixed `src/cart.ts`, and one pull request opened |
| Brief AC-2 a root worker with no `runAs` | `fixFinding` with no `runAs` | verified | The run gave `error` at stage `workspace` with `check sandbox refuses to run as root without runAs`. The finding stayed InProgress, and the lease was free |
| Probe | `probeCheckSandbox` | verified | With `runAs` it gave `ready`. With no `runAs` it gave `unavailable` with the refusal |
| NFR-065 overhead | Timing loop | verified | `true` took 6.0 ms plain and 30.4 ms in the sandbox, so the sandbox added 24.5 ms for each run, against a 500 ms target |
| Brief AC-3 CI runs the sandbox cases | CI on the pull request | not-verifiable | CI runs only on a pull request into `main`. The `check` job must pass with `REQUIRE_SANDBOX=1` before the merge |

## Notes

- The hostile check counted 400 spawn calls, because Node reports a failed spawn later as an event. The fork loop gives the process limit evidence.
- The REQ-044 and REQ-045 cases ran with no skip in the clean clone, with `REQUIRE_SANDBOX=1`.

## Defects found

- A sandbox that could not start read as a failed check. Two failed checks would block the finding. `runCheck` now probes first and throws (Rework line for REQ-044).
- The security review found that the check could write `.git` hooks, which the worker then ran as root at commit. The sandbox now covers `.git` and drops capabilities (Rework line for REQ-044).
- The security review found that the check could rewrite a fixed file after the policy check. The push now writes each file again (Rework line for REQ-045).
- The security review found that the check reached the local PostgreSQL socket. A network namespace leaves such sockets open. The sandbox now covers the socket folders (Rework line for REQ-044).
- The hostile `.git` run found that the restore rejected a file at the clone root. A test now covers it (Rework line for REQ-045).
