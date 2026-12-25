# Quality gates - purpose

The quality-gates component holds the test for the repository secret scan (ADR-0027).

- `pnpm check` runs `pnpm secrets` first, and CI runs the same check. The `secrets` script runs gitleaks over the whole git history with `.gitleaks.toml` at the repository root.
- `.gitleaks.toml` extends the default gitleaks rules and holds no allowlist. A real secret in a test file still fails the scan.
- The test runs the real gitleaks binary against scratch repositories. It proves that the configuration catches a planted key and passes `test-` fixture values.
