import { describe, it, expect, afterEach } from "vitest";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import pg from "pg";
import { laneEnv } from "../lane/client.mjs";
import { DS_CONTROL_PATH } from "../../../server/ds/protocol.js";
import { fsGuardedTx } from "../../../server/ds/fsGuard.js";
import { assertWritable } from "../../../server/_core/db/epoch.js";

const DEFAULT_FS_CONTROL = {
  n: 1,
  primary: "firestore",
  open: true,
  frozenAtUs: null,
  protocol: 1,
  rehearsal: null,
  switching: false,
};

describe("ds.boot", () => {
  let appInstance = null;

  afterEach(async () => {
    const { pgProxyUrl, fsProxy } = laneEnv();
    if (appInstance) {
      try {
        const db = getFirestore(appInstance);
        await db.doc(DS_CONTROL_PATH).set(DEFAULT_FS_CONTROL);
        await deleteApp(appInstance);
      } catch {}
      appInstance = null;
    }
    const client = new pg.Client({ connectionString: pgProxyUrl });
    try {
      await client.connect();
      await client.query(`
        UPDATE fs.meta SET value = jsonb_build_object(
          'n', 1, 'primary', 'supabase', 'open', true, 'frozenAtUs', null, 'protocol', 1, 'switching', false,
          'rehearsal', jsonb_build_object('token', 'REH-20261022T0600KST', 'roundTripId', 'rt1', 'startedAtUs', (extract(epoch from clock_timestamp())*1000000)::bigint - 1000000, 'deadlineUs', (extract(epoch from clock_timestamp())*1000000)::bigint + 500000000, 'phase', 'to_s')
        ) WHERE key = 'control';
      `);
    } catch {} finally {
      await client.end().catch(() => {});
    }
  });

  it("ds.boot.supabaseRefused", async () => {
    const { fsProxy, pgProxyUrl, customerBase } = laneEnv();
    process.env.FIRESTORE_EMULATOR_HOST = fsProxy;
    appInstance = initializeApp({ projectId: "coway-2026" }, `boot-refused-${Date.now()}`);
    const db = getFirestore(appInstance);

    const sNoReh = { ...DEFAULT_FS_CONTROL, primary: "supabase", rehearsal: null };
    await db.doc(DS_CONTROL_PATH).set(sNoReh);

    const pgClient = new pg.Client({ connectionString: pgProxyUrl });
    await pgClient.connect();
    try {
      await pgClient.query("UPDATE fs.meta SET value = $1::jsonb WHERE key = 'control';", [JSON.stringify(sNoReh)]);

      // Customer app /api/health should return 503 DS_NOT_READY
      if (customerBase) {
        const res = await fetch(`${customerBase}/api/health`, { signal: AbortSignal.timeout(3000) });
        expect(res.status).toBe(503);
        const json = await res.json();
        expect(json.code).toBe("DS_NOT_READY");
      }

      // PG write blocked with NOT_READY
      await pgClient.query("BEGIN;");
      await expect(assertWritable(pgClient)).rejects.toThrow(/NOT_READY/);
      await pgClient.query("ROLLBACK;");
    } finally {
      await pgClient.end().catch(() => {});
    }
  });

  it("ds.boot.rehearsalWindow", async () => {
    const { fsProxy, pgProxyUrl } = laneEnv();
    process.env.FIRESTORE_EMULATOR_HOST = fsProxy;
    appInstance = initializeApp({ projectId: "coway-2026" }, `boot-window-${Date.now()}`);
    const db = getFirestore(appInstance);

    const pgClient = new pg.Client({ connectionString: pgProxyUrl });
    await pgClient.connect();
    try {
      const timeRes = await pgClient.query("SELECT (extract(epoch from clock_timestamp())*1000000)::bigint as now_us;");
      const nowUs = Number(timeRes.rows[0].now_us);
      const deadlineUs = nowUs + 4_000_000; // 4 seconds window

      const rehRec = {
        n: 1, primary: "supabase", open: true, frozenAtUs: null, protocol: 1, switching: false,
        rehearsal: { token: "REH-20261022T0600KST", roundTripId: "rt1", startedAtUs: nowUs - 1_000_000, deadlineUs, phase: "to_s" },
      };
      await pgClient.query("UPDATE fs.meta SET value = $1::jsonb WHERE key = 'control';", [JSON.stringify(rehRec)]);

      // Inside window: S write allowed
      await pgClient.query("BEGIN;");
      await assertWritable(pgClient);
      await pgClient.query("COMMIT;");

      // Wait until deadline passes (4.2 seconds)
      await new Promise((r) => setTimeout(r, 4200));

      // After deadline: rejected based on PG clock_timestamp()
      await pgClient.query("BEGIN;");
      await expect(assertWritable(pgClient)).rejects.toThrow(/REHEARSAL_WINDOW/);
      await pgClient.query("ROLLBACK;");

      // Corrupted rehearsal tests (deadline manipulated to far future, missing token, future startedAtUs)
      const corruptVariants = [
        { ...rehRec, rehearsal: { ...rehRec.rehearsal, token: "invalid_format" } },
        { ...rehRec, rehearsal: { ...rehRec.rehearsal, startedAtUs: 1000, deadlineUs: 1000 + 16 * 60 * 1_000_000 } },
        { ...rehRec, rehearsal: { ...rehRec.rehearsal, startedAtUs: nowUs + 100_000_000, deadlineUs: nowUs + 200_000_000 } },
      ];

      for (const bad of corruptVariants) {
        await pgClient.query("UPDATE fs.meta SET value = $1::jsonb WHERE key = 'control';", [JSON.stringify(bad)]);
        await pgClient.query("BEGIN;");
        await expect(assertWritable(pgClient)).rejects.toThrow();
        await pgClient.query("ROLLBACK;");

        // Also verify Firestore fsGuardedTx rejects when bad record is in _ds/control
        await db.doc(DS_CONTROL_PATH).set(bad);
        await expect(fsGuardedTx(db, async (tx) => tx.set(db.doc("items/t"), { x: 1 }))).rejects.toThrow();
      }
    } finally {
      await pgClient.end().catch(() => {});
    }
  });
});
