# Dependency Graph

> This doc shows which component imports which. Its manifest in `docs/manifest/` fixes its scope.

## Graph

```mermaid
flowchart LR
    application --> domain
    test-support --> application
    test-support --> domain
    application -.dev and demo only.-> test-support
    adapters --> application
    adapters --> domain
    adapters -.tests only.-> test-support
    domain -.tests only.-> test-support
    browser --> application
    browser --> domain
    browser -.tests only.-> test-support
    model-gateway --> application
    repository --> application
    observability --> application
    quality-gates
```

## Rules

- The domain imports nothing outside its own files. Its tests read the example catalogue through test-support.
- Production code in application never imports test-support. Only its tests and `src/demo.ts` do.
- Only browser imports `playwright`. No other component launches a browser.
- Only model-gateway imports `@anthropic-ai/sdk`. No other component sends a request to a model API.
- Only repository runs `git`, calls the GitHub API, or runs the util-linux sandbox programs. It runs each program through `execFile` with no shell.
- Only observability calls the OpenTelemetry API. Application reaches it through the `Telemetry` port.
- Only adapters imports `pg`. Its tests import test-support for the contract suites.
- Only adapters reads the operator directory file. It reads with `node:fs/promises` and never writes the file.
- The domain builds the dedup basis as text. Application hashes it with `node:crypto`, so the domain stays free of Node imports.
- quality-gates imports no component. Its tests use Node built-ins, Vitest, `git`, and the gitleaks binary. They also read the CI workflow files as text, and run the oxlint binary.
