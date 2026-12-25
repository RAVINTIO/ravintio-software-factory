# Observability - purpose

The observability component implements the `Telemetry` port from `@ravintio/application` on the OpenTelemetry API (ADR-0025).

- `OpenTelemetryTelemetry` runs spans through a tracer and records counters and histograms through a meter.
- It ships no SDK and no exporter. The operator's process registers them, so any OpenTelemetry platform receives the signals.
- It holds no attribute rule. Application filters every attribute before it calls the port.
