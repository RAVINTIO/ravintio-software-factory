// REGRESSION-CANDIDATE: covers the PostgreSQL security event store running the shared contract against a migrated schema and migration 0008 creating its table and kind check, tagged for human review
// req-032: PostgresSecurityEventStore runs the shared contract. Runs only when DATABASE_URL is set.
import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { securityEventStoreContract } from "@ravintio/test-support";
import { migrate, PostgresSecurityEventStore } from "../src/index.ts";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const suite = DATABASE_URL === undefined || DATABASE_URL === "" ? describe.skip : describe;

suite("req-032 postgres security event store", () => {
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

  describe("req-032 migration 0008", () => {
    beforeEach(async () => {
      await truncate();
    });

    it("req-032 migration 0008 creates security_events with a seq column", async () => {
      const columns = await pool.query<{ column_name: string }>(
        "SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'security_events'",
      );
      expect(columns.rows.map((row) => row.column_name)).toEqual(expect.arrayContaining(["seq"]));
    });

    it("req-032 AC-3 the check constraint refuses an unknown kind and writes nothing", async () => {
      const insert = pool.query(
        "INSERT INTO security_events (kind, occurred_at, correlation_id, event) VALUES ($1, $2, $3, $4)",
        ["unknown-kind", "2026-01-01T00:00:00.000Z", "corr-1", "{}"],
      );
      await expect(insert).rejects.toThrow(/check constraint/);

      const rows = await pool.query("SELECT 1 FROM security_events");
      expect(rows.rowCount).toBe(0);
    });
  });

  securityEventStoreContract("PostgresSecurityEventStore", async () => {
    await truncate();
    return new PostgresSecurityEventStore(pool);
  });
});
