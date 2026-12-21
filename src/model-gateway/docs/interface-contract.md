# Model gateway - interface contract

Import from `@ravintio/model-gateway`.

| Export | Contract |
|--------|----------|
| `ClaudeModelProvider({ apiKey, baseURL? })` | Implements `ModelProvider` with the name `claude`. The SDK client runs with `maxRetries: 0` |

The caller passes the key from its own environment. No file in the repository holds a key or a model id.

`complete` maps a reply as follows:

| Reply | `ModelResponse` |
|-------|-----------------|
| `stop_reason` `refusal` | `failed` with `refusal` |
| `stop_reason` `max_tokens` | `failed` with `truncated` |
| Any other reply | `completed` with the joined text blocks and the token counts |
| `RateLimitError` | `failed` with `rate-limited` |
| `AuthenticationError` or `PermissionDeniedError` | `failed` with `auth` |
| `BadRequestError` or another 4xx | `failed` with `invalid-request` |
| `APIConnectionTimeoutError` | `failed` with `timeout` |
| `APIConnectionError` | `failed` with `network` |
| Any other `APIError` | `failed` with `provider-error` |

For an SDK error, `detail` holds the error class name and the HTTP status only. A refusal gives `stop_reason refusal`, and a truncation gives `stop_reason max_tokens`.
