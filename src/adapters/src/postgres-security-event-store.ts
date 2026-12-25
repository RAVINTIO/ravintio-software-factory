import type pg from "pg";
import type { SecurityEvent, SecurityEventStore } from "@ravintio/application";

export class PostgresSecurityEventStore implements SecurityEventStore {
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  async record(event: SecurityEvent, subject: string): Promise<void> {
    await this.pool.query(
      "INSERT INTO security_events (kind, occurred_at, correlation_id, subject, event) VALUES ($1, $2, $3, $4, $5)",
      [event.kind, event.occurredAt, event.correlationId, subject, JSON.stringify(event)],
    );
  }

  async countSince(subject: string, since: string): Promise<number> {
    const result = await this.pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM security_events WHERE subject = $1 AND occurred_at >= $2",
      [subject, since],
    );
    return result.rows[0]?.count ?? 0;
  }

  async pruneBefore(before: string): Promise<number> {
    const result = await this.pool.query("DELETE FROM security_events WHERE occurred_at < $1", [before]);
    return result.rowCount ?? 0;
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
