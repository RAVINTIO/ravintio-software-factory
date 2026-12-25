# Quality gates - interface contract

The component exports nothing. Its contract is the repository's scan set-up.

| Item | Contract |
|------|----------|
| `.gitleaks.toml` | Extends the default rules with `useDefault = true`. No allowlist |
| `pnpm secrets` | Runs `gitleaks git --no-banner --redact --config .gitleaks.toml`. Exit 1 on a finding |
| `pnpm check` | Runs `pnpm secrets` before the type check, the tests, and the mutation runs |
| CI `check` job | Checks out the full history, installs gitleaks v8.30.1, and sets `REQUIRE_GITLEAKS=1` |

A test fixture uses a `test-` value, such as `test-key` or `test-token`, which no default rule matches.
