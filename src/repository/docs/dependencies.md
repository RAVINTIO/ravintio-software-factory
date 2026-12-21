# Repository - dependencies

- Runtime: `@ravintio/application` for the port types, and `@ravintio/domain`. It adds no third-party package.
- Programs: `git` on `PATH`. The workspace runs it through `execFile` with no shell.
- Service: the GitHub REST API pulls endpoint. Tests use a local HTTP server and a local bare repository, and never call GitHub.
