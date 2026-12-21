import type { Clock } from "@ravintio/application";

export class FixedClock implements Clock {
  private readonly time: string;

  constructor(time: string) {
    this.time = time;
  }

  now(): string {
    return this.time;
  }
}
