import type { SecurityEvent, SecurityEventStore } from "@ravintio/application";

export class RecordingSecuritySink implements SecurityEventStore {
  readonly events: SecurityEvent[] = [];
  private readonly subjects: string[] = [];

  async record(event: SecurityEvent, subject: string): Promise<void> {
    this.events.push(structuredClone(event));
    this.subjects.push(subject);
  }

  async countSince(subject: string, since: string): Promise<number> {
    const from = Date.parse(since);
    return this.events.filter((event, i) => this.subjects[i] === subject && Date.parse(event.occurredAt) >= from).length;
  }

  async recent(limit: number): Promise<readonly SecurityEvent[]> {
    if (limit < 1) return [];
    return structuredClone(this.events.slice(-limit).reverse());
  }
}
