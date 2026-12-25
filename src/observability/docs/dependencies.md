# Observability - dependencies

- Runtime: `@ravintio/application` for the port types, and `@opentelemetry/api` 1.10.0.
- Tests only: `@opentelemetry/sdk-trace` 3.2.0 and `@opentelemetry/sdk-metrics` 3.2.0, for in-memory exporters.
- Service: none. With no registered SDK, the API gives no-op instruments.
