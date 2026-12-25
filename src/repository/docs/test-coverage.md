# Repository - test coverage

`test/test-req-025-repository-adapters.test.ts` runs both adapters against local fakes. The tests check:

- A clone, write, check, and push against a local bare repository.
- Path containment, the check environment, the timeout, and the output cut.
- A push that adds only the written paths and replaces an existing branch.
- The host headers, the list query, the create body, and an error that holds no token.

`test/test-req-044-check-sandbox.test.ts` checks the sandbox command, the limits, the network cut, the process limit, and the probe. `test/test-req-045-unprivileged-check-user.test.ts` checks the `runAs` user, the root refusal, a sandbox that cannot start, the `.git` owner, and a check that rewrites a file. A sandbox case fails when `REQUIRE_SANDBOX=1` and the probe reports `unavailable`. Otherwise it skips.

This component has no mutation run, as for adapters (ADR-0007). The local tests check its behaviour.
