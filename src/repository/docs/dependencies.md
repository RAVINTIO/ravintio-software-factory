# Repository - dependencies

- Runtime: `@ravintio/application` for the port types. It adds no third-party package.
- Programs: `git` on `PATH`, and util-linux `unshare`, `prlimit`, and `setpriv`. The workspace runs each through `execFile` with no shell.
- Service: the GitHub REST API pulls endpoint. Tests use a local HTTP server and a local bare repository, and never call GitHub.
