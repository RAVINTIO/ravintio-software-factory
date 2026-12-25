import type { SecurityEvent, SecurityEventStore } from "@ravintio/application";

export class RecordingSecuritySink implements SecurityEventStore {
  readonly events: SecurityEvent[] = [];

  async record(event: SecurityEvent): Promise<void> {
    this.events.push(structuredClone(event));
  }

  async recent(limit: number): Promise<readonly SecurityEvent[]> {
    if (limit < 1) return [];
    return structuredClone(this.events.slice(-limit).reverse());
  }
}
