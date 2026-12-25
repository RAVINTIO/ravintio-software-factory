# Repository - risk

| Risk | Mitigation |
|------|-----------|
| A model-written path escapes the clone | `read` and `write` resolve each path and its links, and reject one outside the clone or inside `.git/`. Tests write `../x` and write through a link |
| The check command reads a worker secret | `runCheck` passes `PATH`, `HOME`, and `CI` only. A test lists the environment keys |
| A check command runs for ever | `runCheck` stops it with `SIGKILL` at `checkTimeoutMs`. The PID namespace ends its children, and a CPU limit caps its CPU time |
| A hostile check reaches the network | The check runs in a network namespace with no interface up. A test connects to loopback and a public address |
| A hostile check forks or writes without end | `prlimit` caps processes, file size, and open files. A test forks 300 times |
| A root worker runs the check as root | The check needs `runAs`, and `setpriv` drops to it with no capabilities. A test checks the user id |
| A check reaches a local service through a Unix socket | Empty tmpfs mounts cover `/tmp`, `/var/tmp`, `/run`, and `/dev/shm`. A test connects to a socket under `/tmp` |
| A check plants a `.git` hook or config that the worker runs at commit | An empty tmpfs covers `.git` in the sandbox, `.git` stays with the worker, and the check holds no capability. A test tries each |
| A check rewrites a fixed file after the policy check | `commitAndPush` writes each recorded file again and never follows a link. A test rewrites a file |
| A sandbox that cannot start reads as a failed check | `runCheck` probes first and throws, so the finding stays InProgress |
| A shell expands a model-written argument | Every program runs through `execFile` with no shell. A test passes `$HOME;echo` literally |
| A host error carries the token into a record | The error names the method and the status only. A test checks a 422 |
| The fixer merges or deletes a branch | The host calls only the pulls list and create endpoints |
