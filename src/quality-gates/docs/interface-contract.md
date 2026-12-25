# Quality gates - interface contract

The component exports nothing. Its contract is the repository's scan set-up and CI workflows.

| Item | Contract |
|------|----------|
| `.gitleaks.toml` | Extends the default rules with `useDefault = true`. No allowlist |
| `pnpm secrets` | Runs `gitleaks git --no-banner --redact --config .gitleaks.toml`. Exit 1 on a finding |
| `.oxlintrc.json` | Turns on the `typescript`, `unicorn`, `oxc`, and `import` plugins, the `correctness` category, and six more rules, all as errors |
| `pnpm lint` | Runs `oxlint --type-aware --deny-warnings src`. `oxlint-tsgolint` supplies the type-aware rules |
| `pnpm check` | Runs `pnpm secrets`, then `pnpm lint`, before the type check, the tests, and the mutation runs |
| CI `check` job | Checks out the full history, installs gitleaks v8.30.1 from a release archive with a pinned SHA-256, and sets `REQUIRE_GITLEAKS=1` |
| `.github/workflows/mutation.yml` | Runs `pnpm mutate` each Monday at 04:23 UTC and on demand, with `contents: read` and a 30-minute timeout |
| Each `uses:` line in both workflows | Pins a 40-character commit SHA |

A test fixture uses a `test-` value, such as `test-key` or `test-token`, which no default rule matches.
