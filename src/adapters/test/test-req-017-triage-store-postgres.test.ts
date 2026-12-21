// REGRESSION-CANDIDATE: covers the PostgreSQL triage store running the shared contract against a migrated schema and migration 0005 creating its tables, tagged for human review
// req-017: PostgresTriageStore runs the shared contract. Runs only when DATABASE_URL is set.
import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { triageStoreContract } from "@ravintio/test-support";
import { migrate, PostgresTriageStore } from "../src/index.ts";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const suite = DATABASE_URL === undefined || DATABASE_URL === "" ? describe.skip : describe;

suite("req-017 postgres triage store", () => {
  let admin: pg.Pool;
  let pool: pg.Pool;
  let schema: string;

  const newSchemaName = (): string => `t_${Date.now()}_${randomBytes(4).toString("hex")}`;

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

  it("req-017 migration 0005 creates the dedup and decision tables and the finding index", async () => {
    const tables = await pool.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()",
    );
    expect(tables.rows.map((row) => row.table_name)).toEqual(
      expect.arrayContaining(["dedup_keys", "dedup_sightings", "triage_decisions"]),
    );
    const indexes = await pool.query<{ indexname: string }>(
      "SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND tablename = 'triage_decisions'",
    );
    expect(indexes.rows.map((row) => row.indexname)).toContain("triage_decisions_finding");
  });

  triageStoreContract("PostgresTriageStore", async () => {
    await pool.query("TRUNCATE dedup_sightings, dedup_keys, triage_decisions");
    return { store: new PostgresTriageStore(pool) };
  });
});
