# Model gateway - test coverage

`test/test-req-021-claude-adapter.test.ts` runs `ClaudeModelProvider` against a local HTTP server. The tests check:

- The request body, and the key in the `Authorization: Bearer` header.
- The reply mapping and each error category.
- One request for each 4xx and 5xx.
- A failure detail that holds no key.

This component has no mutation run, as for adapters (ADR-0007). The local server tests check its behaviour.
