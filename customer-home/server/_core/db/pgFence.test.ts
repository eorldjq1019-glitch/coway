import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { setPoolForTest, closePool } from "./pool.js";
import { withTx, withRead } from "./withTx.js";
import { assertWritable } from "./epoch.js";
import { DbError, DB_ERR_UNAVAILABLE } from "./errors.js";

describe("ds.fence.barrierPg (단위)", () => {
  let pglite: PGlite;

  beforeEach(async () => {
    pglite = new PGlite();
    await pglite.exec(`
      CREATE SCHEMA IF NOT EXISTS fs;
      CREATE TABLE IF NOT EXISTS fs.meta (
        key text PRIMARY KEY,
        value jsonb NOT NULL
      );
      CREATE TABLE IF NOT EXISTS test_pg_leads (
        id text PRIMARY KEY,
        name text NOT NULL
      );
      INSERT INTO fs.meta (key, value)
      VALUES ('control', '{"n": 1, "primary": "supabase", "open": true, "frozenAtUs": null, "protocol": 1, "rehearsal": null, "switching": false}'::jsonb)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
    `);
    setPoolForTest(pglite);
  });

  afterEach(async () => {
    await closePool();
    setPoolForTest(null);
  });

  it("allows writes when control row is valid and inside rehearsal window", async () => {
    const timeRes = await pglite.query<{ now_us: string }>("SELECT (extract(epoch from clock_timestamp())*1000000)::bigint as now_us;");
    const nowUs = Number(timeRes.rows[0].now_us);
    const validReh = JSON.stringify({
      n: 1, primary: "supabase", open: true, frozenAtUs: null, protocol: 1, switching: false,
      rehearsal: { token: "REH-20261022T0600KST", roundTripId: "rt1", startedAtUs: nowUs - 10_000_000, deadlineUs: nowUs + 100_000_000, phase: "to_s" },
    });
    await pglite.query("UPDATE fs.meta SET value = $1::jsonb WHERE key = 'control';", [validReh]);

    await withTx(async (client) => {
      await client.query("INSERT INTO test_pg_leads (id, name) VALUES ('l1', 'Alice');");
    });
    const res = await pglite.query<{ count: string }>("SELECT count(*) FROM test_pg_leads WHERE id = 'l1';");
    expect(Number(res.rows[0]?.count ?? 0)).toBe(1);
  });

  it("blocks writes with code 14 when control row open is false and writes 0 rows", async () => {
    await pglite.exec(`UPDATE fs.meta SET value = '{"n": 1, "primary": "supabase", "open": false, "frozenAtUs": null, "protocol": 1, "rehearsal": null, "switching": false}'::jsonb WHERE key = 'control';`);
    let err: unknown;
    try {
      await withTx(async (client) => {
        await client.query("INSERT INTO test_pg_leads (id, name) VALUES ('l2', 'Bob');");
      });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(DbError);
    expect((err as DbError).code).toBe(DB_ERR_UNAVAILABLE);
    expect((err as DbError).message).toContain("CLOSED");

    const check = await pglite.query<{ count: string }>("SELECT count(*) FROM test_pg_leads WHERE id = 'l2';");
    expect(Number(check.rows[0]?.count ?? 0)).toBe(0);
  });

  it("blocks writes when primary is firestore (NOT_PRIMARY) or protocol mismatches", async () => {
    await pglite.exec(`UPDATE fs.meta SET value = '{"n": 1, "primary": "firestore", "open": true, "frozenAtUs": null, "protocol": 1, "rehearsal": null, "switching": false}'::jsonb WHERE key = 'control';`);
    await expect(withTx(async (client) => client.query("SELECT 1;"))).rejects.toMatchObject({
      code: DB_ERR_UNAVAILABLE,
    });

    await pglite.exec(`UPDATE fs.meta SET value = '{"n": 1, "primary": "supabase", "open": true, "frozenAtUs": null, "protocol": 99, "rehearsal": null, "switching": false}'::jsonb WHERE key = 'control';`);
    await expect(withTx(async (client) => client.query("SELECT 1;"))).rejects.toMatchObject({
      code: DB_ERR_UNAVAILABLE,
    });
  });

  it("blocks writes when control row is missing or malformed JSON", async () => {
    await pglite.exec("DELETE FROM fs.meta WHERE key = 'control';");
    await expect(withTx(async (client) => client.query("SELECT 1;"))).rejects.toMatchObject({
      code: DB_ERR_UNAVAILABLE,
    });

    await pglite.exec("INSERT INTO fs.meta (key, value) VALUES ('control', '\"invalid_plain_string\"'::jsonb);");
    await expect(withTx(async (client) => client.query("SELECT 1;"))).rejects.toMatchObject({
      code: DB_ERR_UNAVAILABLE,
    });
  });

  it("blocks writes for corrupted rehearsal records (missing field, deadline future manipulation)", async () => {
    const corruptRows = [
      '{"n":1,"primary":"supabase","open":true,"frozenAtUs":null,"protocol":1,"switching":false,"rehearsal":{"token":"bad","roundTripId":"r1","startedAtUs":100,"deadlineUs":200,"phase":"to_s"}}',
      '{"n":1,"primary":"supabase","open":true,"frozenAtUs":null,"protocol":1,"switching":false,"rehearsal":{"token":"REH-20261022T0600KST","roundTripId":"r1","startedAtUs":100,"deadlineUs":100000000000000,"phase":"to_s"}}',
      '{"n":1,"primary":"supabase","open":true,"frozenAtUs":null,"protocol":1,"switching":false,"rehearsal":{"token":"REH-20261022T0600KST","roundTripId":"r1","startedAtUs":2000000000000000,"deadlineUs":2000000000001000,"phase":"to_s"}}',
    ];
    for (const raw of corruptRows) {
      await pglite.query(`UPDATE fs.meta SET value = $1::jsonb WHERE key = 'control';`, [raw]);
      await expect(withTx(async (client) => client.query("SELECT 1;"))).rejects.toMatchObject({
        code: DB_ERR_UNAVAILABLE,
      });
    }
  });

  it("rehearsal window allows writes before deadline and blocks when expired", async () => {
    // Current storage time from clock_timestamp()
    const timeRes = await pglite.query<{ now_us: string }>("SELECT (extract(epoch from clock_timestamp())*1000000)::bigint as now_us;");
    const nowUs = Number(timeRes.rows[0].now_us);

    // Far future deadline -> allowed
    const validFuture = JSON.stringify({
      n: 1, primary: "supabase", open: true, frozenAtUs: null, protocol: 1, switching: false,
      rehearsal: { token: "REH-20261022T0600KST", roundTripId: "rt1", startedAtUs: nowUs - 10_000_000, deadlineUs: nowUs + 100_000_000, phase: "to_s" },
    });
    await pglite.query("UPDATE fs.meta SET value = $1::jsonb WHERE key = 'control';", [validFuture]);
    await withTx(async (client) => {
      await client.query("SELECT 1;");
    });

    // Past deadline -> blocked
    const expired = JSON.stringify({
      n: 1, primary: "supabase", open: true, frozenAtUs: null, protocol: 1, switching: false,
      rehearsal: { token: "REH-20261022T0600KST", roundTripId: "rt1", startedAtUs: nowUs - 20_000_000, deadlineUs: nowUs - 1000, phase: "to_s" },
    });
    await pglite.query("UPDATE fs.meta SET value = $1::jsonb WHERE key = 'control';", [expired]);
    await expect(withTx(async (client) => client.query("SELECT 1;"))).rejects.toMatchObject({
      code: DB_ERR_UNAVAILABLE,
    });
  });

  it("readonly transaction skips fence check and nested withTx reuses check", async () => {
    await pglite.exec(`UPDATE fs.meta SET value = '{"n": 1, "primary": "supabase", "open": false, "frozenAtUs": null, "protocol": 1, "rehearsal": null, "switching": false}'::jsonb WHERE key = 'control';`);

    // withRead skips fence check
    const r = await withRead(async (client) => {
      const res = await client.query<{ num: number }>("SELECT 42 as num;");
      return res.rows[0].num;
    });
    expect(r).toBe(42);

    // Nested withTx does not re-check when already checked
    const timeRes = await pglite.query<{ now_us: string }>("SELECT (extract(epoch from clock_timestamp())*1000000)::bigint as now_us;");
    const nowUs = Number(timeRes.rows[0].now_us);
    const validReh = JSON.stringify({
      n: 1, primary: "supabase", open: true, frozenAtUs: null, protocol: 1, switching: false,
      rehearsal: { token: "REH-20261022T0600KST", roundTripId: "rt1", startedAtUs: nowUs - 10_000_000, deadlineUs: nowUs + 100_000_000, phase: "to_s" },
    });
    await pglite.query("UPDATE fs.meta SET value = $1::jsonb WHERE key = 'control';", [validReh]);
    await withTx(async (c1) => {
      await withTx(async (c2) => {
        expect(c1).toBe(c2);
      });
    });
  });

  it("ensures withTx.ts is the only non-test server file importing db/epoch.js", () => {
    const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../");
    function getFiles(dir: string): string[] {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const files: string[] = [];
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) files.push(...getFiles(full));
        else if (e.isFile() && (full.endsWith(".ts") || full.endsWith(".js")) && !full.includes(".test.")) {
          files.push(full);
        }
      }
      return files;
    }
    const matching = getFiles(serverDir)
      .filter((f) => !f.endsWith("epoch.ts") && !f.endsWith("epoch.js") && fs.readFileSync(f, "utf8").includes("epoch.js"))
      .map((f) => path.relative(serverDir, f).replace(/\\/g, "/"));
    expect(matching).toEqual(["_core/db/withTx.ts"]);
  });
});
