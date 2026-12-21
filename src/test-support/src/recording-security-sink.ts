import type { SecurityEvent, SecurityEventSink } from "@ravintio/application";

export class RecordingSecuritySink implements SecurityEventSink {
  readonly events: SecurityEvent[] = [];

  async record(event: SecurityEvent): Promise<void> {
    this.events.push(structuredClone(event));
  }
}
