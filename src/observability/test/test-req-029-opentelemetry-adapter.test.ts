import { SpanStatusCode } from "@opentelemetry/api";
import {
  AggregationTemporality,
  InMemoryMetricExporter,
  MeterProvider,
  PeriodicExportingMetricReader,
} from "@opentelemetry/sdk-metrics";
import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from "@opentelemetry/sdk-trace";
import { describe, expect, it, vi } from "vitest";
import { INSTRUMENTATION_SCOPE, OpenTelemetryTelemetry } from "../src/index.ts";

class BoomError extends Error {}

function tracing() {
  const exporter = new InMemorySpanExporter();
  const provider = new TracerProvider({ spanProcessors: [new SimpleSpanProcessor({ exporter })] });
  const telemetry = new OpenTelemetryTelemetry({ tracer: provider.getTracer("test") });
  return { exporter, telemetry };
}

function metering() {
  const exporter = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
  const reader = new PeriodicExportingMetricReader({ exporter });
  const provider = new MeterProvider({ readers: [reader] });
  const telemetry = new OpenTelemetryTelemetry({ meter: provider.getMeter("test") });
  const collect = async () => {
    await provider.forceFlush();
    const batches = exporter.getMetrics();
    const latest = batches[batches.length - 1];
    return latest?.scopeMetrics.flatMap((scope) => scope.metrics) ?? [];
  };
  return { telemetry, collect };
}

describe("req-029-opentelemetry-adapter: Telemetry on the OpenTelemetry API", () => {
  it("AC-1: exports a successful span with its attributes and status OK", async () => {
    const { exporter, telemetry } = tracing();

    const result = await telemetry.span("worker.step", { "worker.id": "w-1" }, async (span) => {
      span.set({ outcome: "done" });
      return 42;
    });

    expect(result).toBe(42);
    const spans = exporter.getFinishedSpans();
    expect(spans).toHaveLength(1);
    expect(spans[0]?.name).toBe("worker.step");
    expect(spans[0]?.attributes).toEqual({ "worker.id": "w-1", outcome: "done" });
    expect(spans[0]?.status.code).toBe(SpanStatusCode.OK);
    expect(spans[0]?.ended).toBe(true);
  });

  it("AC-1: exports a failed span with the error class only and rethrows", async () => {
    const { exporter, telemetry } = tracing();
    const message = "untrusted page text";
    const error = new BoomError(message);

    await expect(
      telemetry.span("model.call", { "model.id": "m-1" }, async () => {
        throw error;
      }),
    ).rejects.toBe(error);

    const spans = exporter.getFinishedSpans();
    expect(spans).toHaveLength(1);
    const span = spans[0]!;
    expect(span.status.code).toBe(SpanStatusCode.ERROR);
    expect(span.attributes).toEqual({ "model.id": "m-1", "error.type": "BoomError" });
    expect(span.ended).toBe(true);
    expect(span.events).toEqual([]);
    expect(JSON.stringify([span.attributes, span.status])).not.toContain(message);
  });

  it("AC-2: sums counts and exports histograms with their units", async () => {
    const { telemetry, collect } = metering();
    const attributes = { "worker.id": "w-1" };

    telemetry.count("ravintio.worker.steps", 2, attributes);
    telemetry.count("ravintio.worker.steps", 3, attributes);
    telemetry.record("ravintio.worker.step.duration", 120, attributes);
    telemetry.record("ravintio.model.cost", 0.5, attributes);
    const metrics = await collect();
    const byName = (name: string) => metrics.find((metric) => metric.descriptor.name === name);

    expect(byName("ravintio.worker.steps")?.dataPoints).toMatchObject([{ value: 5, attributes }]);
    expect(byName("ravintio.worker.step.duration")).toMatchObject({
      descriptor: { unit: "ms" },
      dataPoints: [{ attributes, value: { count: 1, sum: 120 } }],
    });
    expect(byName("ravintio.model.cost")).toMatchObject({
      descriptor: { unit: "USD" },
      dataPoints: [{ attributes, value: { count: 1, sum: 0.5 } }],
    });
  });

  it("creates each instrument once and reuses it", async () => {
    const exporter = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
    const provider = new MeterProvider({ readers: [new PeriodicExportingMetricReader({ exporter })] });
    const meter = provider.getMeter("test");
    const createCounter = vi.spyOn(meter, "createCounter");
    const createHistogram = vi.spyOn(meter, "createHistogram");
    const telemetry = new OpenTelemetryTelemetry({ meter });

    telemetry.count("ravintio.model.calls", 1, {});
    telemetry.count("ravintio.model.calls", 1, {});
    telemetry.record("ravintio.model.cost", 1, {});
    telemetry.record("ravintio.model.cost", 1, {});
    await provider.forceFlush();

    expect(createCounter).toHaveBeenCalledTimes(1);
    expect(createHistogram).toHaveBeenCalledTimes(1);
    const names = exporter
      .getMetrics()
      .at(-1)
      ?.scopeMetrics.flatMap((scope) => scope.metrics.map((metric) => metric.descriptor.name));
    expect(names?.sort()).toEqual(["ravintio.model.calls", "ravintio.model.cost"]);
  });

  it("AC-3: completes every call with no options and no registered SDK", async () => {
    const telemetry = new OpenTelemetryTelemetry();

    await expect(
      telemetry.span("browser.session", {}, async (span) => {
        span.set({ outcome: "done" });
        return "value";
      }),
    ).resolves.toBe("value");
    expect(() => telemetry.count("ravintio.browser.sessions", 1, {})).not.toThrow();
    expect(() => telemetry.record("ravintio.model.cost", 1, {})).not.toThrow();
  });

  it("names the instrumentation scope ravintio", () => {
    expect(INSTRUMENTATION_SCOPE).toBe("ravintio");
  });
});
