# Model gateway - purpose

The model gateway component implements the `ModelProvider` port from `@ravintio/application` with the official Claude SDK, `@anthropic-ai/sdk`.

- `ClaudeModelProvider` sends one Messages API request for each `ModelRequest`.
- The trusted prompt text goes in the system field. The redacted untrusted text goes in one user message.
- It maps each reply and each SDK error to a `ModelResponse`.
- It runs no request guard, output check, or call record. `callModel` in the application component owns those rules.
