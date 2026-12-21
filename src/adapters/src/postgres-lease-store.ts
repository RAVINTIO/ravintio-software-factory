import type pg from "pg";
import type { LeasePutResult, LeaseStore } from "@ravintio/application";
import type { Lease } from "@ravintio/domain";

type LeaseRow = {
  finding_id: string;
  holder: string;
  token: string;
  acquired_at: Date;
  expires_at: Date;
};

export class PostgresLeaseStore implements LeaseStore {
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  async get(findingId: string): Promise<Lease | undefined> {
    const result = await this.pool.query<LeaseRow>(
      "SELECT finding_id, holder, token, acquired_at, expires_at FROM work_leases WHERE finding_id = $1",
      [findingId],
    );
    const row = result.rows[0];
    if (row === undefined) {
      return undefined;
    }
    return {
      findingId: row.finding_id,
      holder: row.holder,
      token: row.token,
      acquiredAt: row.acquired_at.toISOString(),
      expiresAt: row.expires_at.toISOString(),
    };
  }

  async put(lease: Lease, expectedToken: string | null): Promise<LeasePutResult> {
    const result =
      expectedToken === null
        ? await this.pool.query(
            `INSERT INTO work_leases (finding_id, holder, token, acquired_at, expires_at)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (finding_id) DO NOTHING`,
            [lease.findingId, lease.holder, lease.token, lease.acquiredAt, lease.expiresAt],
          )
        : await this.pool.query(
            `UPDATE work_leases
                SET holder = $2, token = $3, acquired_at = $4, expires_at = $5
              WHERE finding_id = $1 AND token = $6`,
            [lease.findingId, lease.holder, lease.token, lease.acquiredAt, lease.expiresAt, expectedToken],
          );
    return result.rowCount === 1 ? { kind: "ok" } : { kind: "conflict" };
  }

  async remove(findingId: string, token: string): Promise<boolean> {
    const result = await this.pool.query(
      "DELETE FROM work_leases WHERE finding_id = $1 AND token = $2",
      [findingId, token],
    );
    return result.rowCount === 1;
  }
}
