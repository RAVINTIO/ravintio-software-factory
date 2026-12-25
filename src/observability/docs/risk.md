# Observability - risk

| Risk | Mitigation |
|------|-----------|
| An error message carries page text or a secret into a span | The adapter sets the error class name only and never records the exception. A test checks the exported span |
| A free-text attribute reaches the exporter | Application filters every attribute through `telemetryAttributes` before the call |
| No SDK is registered and the operator sees nothing | The observability purpose doc and ADR-0025 state that the operator registers the SDK |
