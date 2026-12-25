import type pg from "pg";
import type { SecurityEvent, SecurityEventStore } from "@ravintio/application";

export class PostgresSecurityEventStore implements SecurityEventStore {
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  async record(event: SecurityEvent): Promise<void> {
    await this.pool.query(
      "INSERT INTO security_events (kind, occurred_at, correlation_id, event) VALUES ($1, $2, $3, $4)",
      [event.kind, event.occurredAt, event.correlationId, JSON.stringify(event)],
    );
  }

  async recent(limit: number): Promise<readonly SecurityEvent[]> {
    if (limit < 1) return [];
    const result = await this.pool.query<{ event: SecurityEvent }>(
      "SELECT event FROM security_events ORDER BY seq DESC LIMIT $1",
      [limit],
    );
    return result.rows.map((row) => row.event);
  }
}
