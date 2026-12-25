# Repository - tech debt

- The check can read world-readable host files, because the sandbox gives it no file system view of its own. The runbook asks for a dedicated host.
- The check can reach a Unix socket outside the four covered folders.
- A check that uses up its CPU seconds makes `unshare` exit 1 with `sigprocmask unblock failed`, so the fixer reads it as a failed check.
