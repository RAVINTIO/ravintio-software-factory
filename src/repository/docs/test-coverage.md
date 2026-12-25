# Repository - test coverage

`test/test-req-025-repository-adapters.test.ts` runs both adapters against local fakes. The tests check:

- A clone, write, check, and push against a local bare repository.
- Path containment, the check environment, the timeout, and the output cut.
- A push that adds only the written paths and replaces an existing branch.
- The host headers, the list query, the create body, and an error that holds no token.

This component has no mutation run, as for adapters (ADR-0007). The local tests check its behaviour.
