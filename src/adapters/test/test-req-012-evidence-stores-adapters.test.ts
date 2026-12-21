// REGRESSION-CANDIDATE: covers the file evidence store and the PostgreSQL observation store running the shared contracts, and the file store confining its writes to its root folder, tagged for human review
// req-012: FileEvidenceStore and PostgresObservationStore run the shared contracts. The PostgreSQL suite runs only when DATABASE_URL is set.
import { randomBytes } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { evidenceStoreContract, observationStoreContract } from "@ravintio/test-support";
import { FileEvidenceStore, migrate, PostgresObservationStore } from "../src/index.ts";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const suite = DATABASE_URL === undefined || DATABASE_URL === "" ? describe.skip : describe;

evidenceStoreContract("FileEvidenceStore", async () => {
  const rootDir = await mkdtemp(join(tmpdir(), "evidence-"));
  return {
    store: new FileEvidenceStore(join(rootDir, "store")),
    close: () => rm(rootDir, { recursive: true, force: true }),
  };
});

describe("req-012 file evidence store confinement", () => {
  it("req-012 a put writes only the digest file inside rootDir and nothing beside it", async () => {
    const base = await mkdtemp(join(tmpdir(), "evidence-base-"));
    try {
      const rootDir = join(base, "store");
      const store = new FileEvidenceStore(rootDir);
      const bytes = Uint8Array.from([1, 2, 3, 4]);

      const { sha256 } = await store.put(bytes, "image/png");

      expect(await readdir(base)).toEqual(["store"]);
      expect(await readdir(rootDir)).toEqual([sha256]);
    } finally {
      await rm(base, { recursive: true, force: true });
    }
  });
});

suite("req-012 postgres observation store", () => {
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

  observationStoreContract("PostgresObservationStore", async () => {
    await pool.query("TRUNCATE observations");
    return { store: new PostgresObservationStore(pool) };
  });
});
