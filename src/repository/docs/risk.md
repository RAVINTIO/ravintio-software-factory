# Repository - risk

| Risk | Mitigation |
|------|-----------|
| A model-written path escapes the clone | `read` and `write` resolve each path and its links, and reject one outside the clone or inside `.git/`. Tests write `../x` and write through a link |
| The check command reads a worker secret | `runCheck` passes `PATH`, `HOME`, and `CI` only. A test lists the environment keys |
| A check command runs for ever | `runCheck` stops it with `SIGKILL` at `checkTimeoutMs` |
| A shell expands a model-written argument | Every program runs through `execFile` with no shell. A test passes `$HOME;echo` literally |
| A host error carries the token into a record | The error names the method and the status only. A test checks a 422 |
| The fixer merges or deletes a branch | The host calls only the pulls list and create endpoints |
