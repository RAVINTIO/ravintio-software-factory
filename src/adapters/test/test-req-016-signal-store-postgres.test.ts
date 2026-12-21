// REGRESSION-CANDIDATE: covers the PostgreSQL finding signal store running the shared contract against a migrated schema, tagged for human review
// req-016: PostgresFindingSignalStore runs the shared contract. Runs only when DATABASE_URL is set.
import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe } from "vitest";
import { findingSignalStoreContract } from "@ravintio/test-support";
import { migrate, PostgresFindingSignalStore } from "../src/index.ts";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const suite = DATABASE_URL === undefined || DATABASE_URL === "" ? describe.skip : describe;

suite("req-016 postgres finding signal store", () => {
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

  findingSignalStoreContract("PostgresFindingSignalStore", async () => {
    await pool.query("TRUNCATE finding_signals");
    return { store: new PostgresFindingSignalStore(pool) };
  });
});
