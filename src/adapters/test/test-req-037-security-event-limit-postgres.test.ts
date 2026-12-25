// REGRESSION-CANDIDATE: covers the PostgreSQL security event store counting events per subject and migration 0010 adding the subject column and index, tagged for human review
// req-037: PostgresSecurityEventStore runs the shared event limit contract. Runs only when DATABASE_URL is set.
import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { securityEventLimitContract } from "@ravintio/test-support";
import { migrate, PostgresSecurityEventStore } from "../src/index.ts";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const suite = DATABASE_URL === undefined || DATABASE_URL === "" ? describe.skip : describe;

suite("req-037 postgres security event limit", () => {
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

  it("req-037 migration 0010 adds a nullable subject column and the subject, occurred_at index", async () => {
    const columns = await pool.query<{ column_name: string; data_type: string; is_nullable: string }>(
      "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'security_events' AND column_name = 'subject'",
    );
    expect(columns.rows).toStrictEqual([{ column_name: "subject", data_type: "text", is_nullable: "YES" }]);

    const indexes = await pool.query<{ indexdef: string }>(
      "SELECT indexdef FROM pg_indexes WHERE schemaname = current_schema() AND tablename = 'security_events' AND indexname = 'security_events_subject_occurred_at'",
    );
    expect(indexes.rows).toHaveLength(1);
    expect(indexes.rows[0]?.indexdef).toMatch(/\(subject, occurred_at\)/);
  });

  securityEventLimitContract("PostgresSecurityEventStore", async () => {
    await truncate();
    return new PostgresSecurityEventStore(pool);
  });
});
