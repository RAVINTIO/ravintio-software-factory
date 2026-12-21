import type { IdGenerator } from "@ravintio/application";

export class SequentialIds implements IdGenerator {
  private readonly prefix: string;
  private counter = 0;

  constructor(prefix: string) {
    this.prefix = prefix;
  }

  next(): string {
    this.counter += 1;
    return `${this.prefix}-${this.counter}`;
  }
}
