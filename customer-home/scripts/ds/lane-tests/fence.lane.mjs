import { describe, it, expect, afterEach } from "vitest";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import pg from "pg";
import { laneEnv } from "../lane/client.mjs";
import { fsGuardedTx, fsGuardedBatch } from "../../../server/ds/fsGuard.js";
import { DS_CONTROL_PATH } from "../../../server/ds/protocol.js";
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

describe("ds.fence", () => {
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

  it("ds.fence.deploySkew", async () => {
    const { fsProxy, pgProxyUrl } = laneEnv();
    process.env.FIRESTORE_EMULATOR_HOST = fsProxy;
    appInstance = initializeApp({ projectId: "coway-2026" }, `skew-${Date.now()}`);
    const db = getFirestore(appInstance);

    const pgClient = new pg.Client({ connectionString: pgProxyUrl });
    await pgClient.connect();
    try {
      await db.doc(DS_CONTROL_PATH).set(DEFAULT_FS_CONTROL);
      await pgClient.query(`
        UPDATE fs.meta SET value = jsonb_build_object(
          'n', 1, 'primary', 'supabase', 'open', true, 'frozenAtUs', null, 'protocol', 1, 'switching', false,
          'rehearsal', jsonb_build_object('token', 'REH-20261022T0600KST', 'roundTripId', 'rt1', 'startedAtUs', (extract(epoch from clock_timestamp())*1000000)::bigint - 1000000, 'deadlineUs', (extract(epoch from clock_timestamp())*1000000)::bigint + 500000000, 'phase', 'to_s')
        ) WHERE key = 'control';
      `);

      await db.doc(DS_CONTROL_PATH).update({ protocol: 2 });
      await pgClient.query("UPDATE fs.meta SET value = jsonb_set(value, '{protocol}', '2'::jsonb) WHERE key = 'control';");

      const docRef = db.collection("lane_skew").doc("doc1");
      await expect(
        fsGuardedTx(db, async (tx) => tx.set(docRef, { skewed: true }), { protocol: 1 })
      ).rejects.toThrow();
      const fsSnap = await docRef.get();
      expect(fsSnap.exists).toBe(false);

      await pgClient.query("BEGIN;");
      await expect(assertWritable(pgClient, 1)).rejects.toThrow(/UNAVAILABLE/);
      await pgClient.query("ROLLBACK;");

      await db.doc(DS_CONTROL_PATH).update({ protocol: 1 });
      await pgClient.query("UPDATE fs.meta SET value = jsonb_set(value, '{protocol}', '1'::jsonb) WHERE key = 'control';");

      await fsGuardedTx(db, async (tx) => tx.set(docRef, { skewed: false }), { protocol: 1 });
      const fsSnapOk = await docRef.get();
      expect(fsSnapOk.data()?.skewed).toBe(false);

      await pgClient.query("BEGIN;");
      await assertWritable(pgClient, 1);
      await pgClient.query("COMMIT;");
    } finally {
      await pgClient.end().catch(() => {});
    }
  });

  it("ds.fence.barrierFs", async () => {
    const { fsProxy } = laneEnv();
    process.env.FIRESTORE_EMULATOR_HOST = fsProxy;
    appInstance = initializeApp({ projectId: "coway-2026" }, `barrier-fs-${Date.now()}`);
    const db = getFirestore(appInstance);
    await db.doc(DS_CONTROL_PATH).set(DEFAULT_FS_CONTROL);

    const targetDoc = db.collection("lane_barrier_fs").doc("b1");
    await targetDoc.delete();

    // 1. When open: true, guarded write succeeds
    await fsGuardedTx(db, async (tx) => {
      tx.set(targetDoc, { committed: true, step: 1 });
    });
    let snap = await targetDoc.get();
    expect(snap.data()?.committed).toBe(true);
    expect(snap.data()?.step).toBe(1);

    // 2. Barrier engaged: update control to open=false (freeze)
    await db.doc(DS_CONTROL_PATH).set({ ...DEFAULT_FS_CONTROL, open: false });

    // 3. Any tx attempt must reject with DsFenceError (CLOSED)
    await expect(
      fsGuardedTx(db, async (tx) => {
        tx.set(targetDoc, { committed: true, step: 2 });
      })
    ).rejects.toThrow(/CLOSED/);

    // Target doc must NOT be updated to step 2
    snap = await targetDoc.get();
    expect(snap.data()?.step).toBe(1);

    // 4. Batch write must also reject with CLOSED
    await expect(
      fsGuardedBatch(db, [
        { type: "set", ref: targetDoc, data: { committed: true, step: 3 } },
      ])
    ).rejects.toThrow(/CLOSED/);

    snap = await targetDoc.get();
    expect(snap.data()?.step).toBe(1);

    // 5. Barrier when primary is supabase
    await db.doc(DS_CONTROL_PATH).set({ ...DEFAULT_FS_CONTROL, open: true, primary: "supabase" });
    await expect(
      fsGuardedTx(db, async (tx) => {
        tx.set(targetDoc, { committed: true, step: 4 });
      })
    ).rejects.toThrow(/NOT_PRIMARY/);

    snap = await targetDoc.get();
    expect(snap.data()?.step).toBe(1);
  });

  it("ds.fence.barrierPg", async () => {
    const { pgProxyUrl } = laneEnv();
    const c1 = new pg.Client({ connectionString: pgProxyUrl });
    const c2 = new pg.Client({ connectionString: pgProxyUrl });
    await c1.connect();
    await c2.connect();

    try {
      await c1.query(`
        UPDATE fs.meta SET value = jsonb_build_object(
          'n', 1, 'primary', 'supabase', 'open', true, 'frozenAtUs', null, 'protocol', 1, 'switching', false,
          'rehearsal', jsonb_build_object('token', 'REH-20261022T0600KST', 'roundTripId', 'rt1', 'startedAtUs', (extract(epoch from clock_timestamp())*1000000)::bigint - 1000000, 'deadlineUs', (extract(epoch from clock_timestamp())*1000000)::bigint + 500000000, 'phase', 'to_s')
        ) WHERE key = 'control';
      `);

      await c1.query("BEGIN;");
      await assertWritable(c1);

      const startTime = Date.now();
      const updatePromise = c2.query("UPDATE fs.meta SET value = jsonb_set(value, '{open}', 'false'::jsonb) WHERE key = 'control';");

      await new Promise((r) => setTimeout(r, 1500));
      await c1.query("COMMIT;");

      await updatePromise;
      const elapsed = Date.now() - startTime;
      expect(elapsed).toBeGreaterThanOrEqual(1400);

      await c1.query("BEGIN;");
      await expect(assertWritable(c1)).rejects.toThrow(/CLOSED/);
      await c1.query("ROLLBACK;");
    } finally {
      await c1.end().catch(() => {});
      await c2.end().catch(() => {});
    }
  });
});
