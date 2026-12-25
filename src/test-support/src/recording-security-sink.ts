import type { SecurityEvent, SecurityEventStore } from "@ravintio/application";

export class RecordingSecuritySink implements SecurityEventStore {
  events: SecurityEvent[] = [];
  private subjects: string[] = [];

  async record(event: SecurityEvent, subject: string): Promise<void> {
    this.events.push(structuredClone(event));
    this.subjects.push(subject);
  }

  async countSince(subject: string, since: string): Promise<number> {
    const from = Date.parse(since);
    return this.events.filter((event, i) => this.subjects[i] === subject && Date.parse(event.occurredAt) >= from).length;
  }

  async pruneBefore(before: string): Promise<number> {
    const cutoff = Date.parse(before);
    const keep = this.events.map((event) => Date.parse(event.occurredAt) >= cutoff);
    const removed = keep.filter((kept) => !kept).length;
    this.events = this.events.filter((_, i) => keep[i]);
    this.subjects = this.subjects.filter((_, i) => keep[i]);
    return removed;
  }

  async recent(limit: number): Promise<readonly SecurityEvent[]> {
    if (limit < 1) return [];
    return structuredClone(this.events.slice(-limit).reverse());
  }
}
