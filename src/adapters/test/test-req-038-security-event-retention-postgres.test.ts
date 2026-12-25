// REGRESSION-CANDIDATE: covers PostgreSQL security event pruning and migration 0010 keeping the kind check, tagged for human review
// req-038: PostgresSecurityEventStore runs the shared retention contract. Runs only when DATABASE_URL is set.
import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { securityEventRetentionContract } from "@ravintio/test-support";
import { migrate, PostgresSecurityEventStore } from "../src/index.ts";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const suite = DATABASE_URL === undefined || DATABASE_URL === "" ? describe.skip : describe;

suite("req-038 postgres security event retention", () => {
  let admin: pg.Pool;
  let pool: pg.Pool;
  let schema: string;

  const newSchemaName = (): string => `t_${Date.now()}_${randomBytes(4).toString("hex")}`;
  const truncate = () => pool.query("TRUNCATE security_events");

  beforeAll(async () => {
    schema = newSchemaName();
    admin = new Pool({ connectionString: DATABASE_URL });
    await admin.query(`CREATE SCHEMA "${schema}"`);
    pool = new Pool({
      connectionString: DATABASE_URL,
      max: 20,
      options: `-c search_path=${schema}`,
    });
    await migrate(pool);
  });

  afterAll(async () => {
    await pool?.end();
    await admin?.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await admin?.end();
  });

  describe("req-038 migration 0010", () => {
    beforeEach(async () => {
      await truncate();
    });

    it("req-038 migration 0010 lets the kind check allow denied-security-prune", async () => {
      await pool.query("INSERT INTO security_events (kind, occurred_at, correlation_id, event) VALUES ($1, $2, $3, $4)", [
        "denied-security-prune",
        "2026-01-01T00:00:00.000Z",
        "corr-1",
        "{}",
      ]);

      const rows = await pool.query("SELECT 1 FROM security_events");
      expect(rows.rowCount).toBe(1);
    });

    it("req-038 after migration 0010 an unknown kind still fails the check constraint", async () => {
      const insert = pool.query(
        "INSERT INTO security_events (kind, occurred_at, correlation_id, event) VALUES ($1, $2, $3, $4)",
        ["unknown-kind", "2026-01-01T00:00:00.000Z", "corr-1", "{}"],
      );
      await expect(insert).rejects.toThrow(/security_events_kind_check/);

      const rows = await pool.query("SELECT 1 FROM security_events");
      expect(rows.rowCount).toBe(0);
    });
  });

  securityEventRetentionContract("PostgresSecurityEventStore", async () => {
    await truncate();
    return new PostgresSecurityEventStore(pool);
  });
});
