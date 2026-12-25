# Observability - test coverage

`test/test-req-029-opentelemetry-adapter.test.ts` runs the adapter against the SDK's in-memory exporters. The tests check:

- A span that succeeds and a span that throws, with status, attributes, and no error message.
- Counter sums, histogram units, and one instrument for each name.
- Calls with no registered SDK.

This component has no mutation run, as for adapters (ADR-0007). The exporter tests check its behaviour.
