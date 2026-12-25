// req-029: the Telemetry port on the OpenTelemetry API. The operator's registered SDK exports the signals.
import { metrics, SpanStatusCode, trace } from "@opentelemetry/api";
import type { Counter, Histogram, Meter, Tracer } from "@opentelemetry/api";
import type {
  CounterName,
  HistogramName,
  SpanHandle,
  SpanName,
  Telemetry,
  TelemetryAttributes,
} from "@ravintio/application";

export const INSTRUMENTATION_SCOPE = "ravintio";

const HISTOGRAM_UNITS: Readonly<Record<HistogramName, string>> = {
  "ravintio.worker.step.duration": "ms",
  "ravintio.model.cost": "USD",
};

export type OpenTelemetryOptions = { readonly tracer?: Tracer; readonly meter?: Meter };

export class OpenTelemetryTelemetry implements Telemetry {
  readonly #tracer: Tracer;
  readonly #meter: Meter;
  readonly #counters = new Map<CounterName, Counter>();
  readonly #histograms = new Map<HistogramName, Histogram>();

  constructor(options: OpenTelemetryOptions = {}) {
    this.#tracer = options.tracer ?? trace.getTracer(INSTRUMENTATION_SCOPE);
    this.#meter = options.meter ?? metrics.getMeter(INSTRUMENTATION_SCOPE);
  }

  span<T>(name: SpanName, attributes: TelemetryAttributes, run: (span: SpanHandle) => Promise<T>): Promise<T> {
    return this.#tracer.startActiveSpan(name, async (span) => {
      try {
        span.setAttributes({ ...attributes });
        const result = await run({
          set: (added) => {
            span.setAttributes({ ...added });
          },
        });
        span.setStatus({ code: SpanStatusCode.OK });
        return result;
      } catch (error) {
        // No message and no recorded exception: either may hold untrusted text.
        span.setStatus({ code: SpanStatusCode.ERROR });
        span.setAttribute("error.type", error instanceof Object ? error.constructor.name : "Error");
        throw error;
      } finally {
        span.end();
      }
    });
  }

  count(name: CounterName, value: number, attributes: TelemetryAttributes): void {
    let counter = this.#counters.get(name);
    if (counter === undefined) {
      counter = this.#meter.createCounter(name);
      this.#counters.set(name, counter);
    }
    counter.add(value, { ...attributes });
  }

  record(name: HistogramName, value: number, attributes: TelemetryAttributes): void {
    let histogram = this.#histograms.get(name);
    if (histogram === undefined) {
      histogram = this.#meter.createHistogram(name, { unit: HISTOGRAM_UNITS[name] });
      this.#histograms.set(name, histogram);
    }
    histogram.record(value, { ...attributes });
  }
}
