// req-010: PostgresCoverageSelectionStore runs the shared contract. Runs only when DATABASE_URL is set.
import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe } from "vitest";
import { coverageSelectionStoreContract } from "@ravintio/test-support";
import { migrate, PostgresCoverageSelectionStore } from "../src/index.ts";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const suite = DATABASE_URL === undefined || DATABASE_URL === "" ? describe.skip : describe;

suite("req-010 postgres coverage selection store", () => {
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

  coverageSelectionStoreContract("PostgresCoverageSelectionStore", async () => {
    await pool.query("TRUNCATE coverage_selections");
    return { store: new PostgresCoverageSelectionStore(pool) };
  });
});
