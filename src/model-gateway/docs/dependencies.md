# Model gateway - dependencies

- Runtime: `@ravintio/application` for the port types, and `@anthropic-ai/sdk` 1.23.0, pinned exactly (ADR-0018).
- Service: the Claude Messages API. Tests use a local HTTP server and never call the live API.
