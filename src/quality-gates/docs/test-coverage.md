# Quality gates - test coverage

`test/test-req-033-secret-scan.test.ts` runs gitleaks against scratch git repositories. The tests check:

- A random high-entropy `api_key` value fails the scan with the rule `generic-api-key`.
- A clean file and a file with `test-key` and `test-token` pass.
- The root `check` script and the CI job run the scan.

The component holds no production code, so it has no mutation run.
