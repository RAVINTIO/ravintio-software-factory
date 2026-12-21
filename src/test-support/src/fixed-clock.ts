import type { Clock } from "@ravintio/application";

/** Deterministic clock: the n-th call to now() returns the start time plus n seconds, counting from 0. */
export class FixedClock implements Clock {
  private readonly startMs: number;
  private calls = 0;

  constructor(startIso: string) {
    this.startMs = Date.parse(startIso);
  }

  now(): string {
    const time = new Date(this.startMs + this.calls * 1000).toISOString();
    this.calls += 1;
    return time;
  }
}
