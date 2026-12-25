import type { CounterName, HistogramName, SpanHandle, SpanName, Telemetry, TelemetryAttributes } from "@ravintio/application";

export type RecordedSpan = {
  readonly name: SpanName;
  readonly attributes: TelemetryAttributes;
  set: TelemetryAttributes;
  errorType: string | null;
};
export type RecordedMetric<N> = { readonly name: N; readonly value: number; readonly attributes: TelemetryAttributes };

export class RecordingTelemetry implements Telemetry {
  readonly spans: RecordedSpan[] = [];
  readonly counts: RecordedMetric<CounterName>[] = [];
  readonly records: RecordedMetric<HistogramName>[] = [];

  async span<T>(name: SpanName, attributes: TelemetryAttributes, run: (span: SpanHandle) => Promise<T>): Promise<T> {
    const entry: RecordedSpan = { name, attributes: { ...attributes }, set: {}, errorType: null };
    this.spans.push(entry);
    try {
      return await run({
        set: (added) => {
          entry.set = { ...entry.set, ...added };
        },
      });
    } catch (error) {
      entry.errorType = error instanceof Object ? error.constructor.name : typeof error;
      throw error;
    }
  }

  count(name: CounterName, value: number, attributes: TelemetryAttributes): void {
    this.counts.push({ name, value, attributes: { ...attributes } });
  }

  record(name: HistogramName, value: number, attributes: TelemetryAttributes): void {
    this.records.push({ name, value, attributes: { ...attributes } });
  }
}
