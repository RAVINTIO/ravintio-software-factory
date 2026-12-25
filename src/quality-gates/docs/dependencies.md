# Quality gates - dependencies

- Runtime: none. The component holds no production code.
- Tests only: Vitest from the repository root, Node built-ins, `git`, and gitleaks v8.30.1 on `PATH`.
- Install gitleaks with `go install github.com/zricethezav/gitleaks/v8@v8.30.1`, then add `$(go env GOPATH)/bin` to `PATH`. CI downloads the v8.30.1 `linux_x64` release archive instead, and checks its SHA-256 (ADR-0034).
