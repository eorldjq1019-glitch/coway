import { describe, it, expect, afterEach } from "vitest";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import pg from "pg";
import { laneEnv, setFault } from "../lane/client.mjs";

describe("ds.lane.smoke", () => {
  afterEach(async () => {
    try { await setFault("fs", "pass"); } catch {}
    try { await setFault("pg", "pass"); } catch {}
  });

  it("ds.lane.fsThroughProxy", async () => {
    const { fsProxy, fsDirect } = laneEnv();
    const origHost = process.env.FIRESTORE_EMULATOR_HOST;

    process.env.FIRESTORE_EMULATOR_HOST = fsProxy;
    const proxyApp = initializeApp({ projectId: "coway-2026" }, `proxy-${Date.now()}`);
    const proxyDb = getFirestore(proxyApp);

    const docId = `smoke-${Date.now()}`;
    await proxyDb.collection("lane_smoke").doc(docId).set({ smoke: true, time: Date.now() });

    process.env.FIRESTORE_EMULATOR_HOST = fsDirect;
    const directApp = initializeApp({ projectId: "coway-2026" }, `direct-${Date.now()}`);
    const directDb = getFirestore(directApp);

    const snap = await directDb.collection("lane_smoke").doc(docId).get();
    expect(snap.exists).toBe(true);
    expect(snap.data()?.smoke).toBe(true);

    await deleteApp(proxyApp);
    await deleteApp(directApp);
    process.env.FIRESTORE_EMULATOR_HOST = origHost;
  });

  it("ds.lane.pgThroughProxy", async () => {
    const { pgProxyUrl } = laneEnv();
    const client = new pg.Client({ connectionString: pgProxyUrl });
    await client.connect();
    try {
      const res1 = await client.query("SELECT 1 as num");
      expect(res1.rows[0].num).toBe(1);

      const meta = await client.query("SELECT * FROM fs.meta WHERE key = 'epoch'");
      expect(meta.rows.length).toBe(1);
      expect(meta.rows[0].value?.open).toBe(true);
    } finally {
      await client.end();
    }
  });

  it("ds.lane.fsHang", async () => {
    const { fsProxy } = laneEnv();
    await setFault("fs", "hang");

    const hangPromise = fetch(`http://${fsProxy}/`, {
      signal: AbortSignal.timeout(2000),
    });
    await expect(hangPromise).rejects.toThrow();

    await setFault("fs", "pass");
    const res = await fetch(`http://${fsProxy}/`, {
      signal: AbortSignal.timeout(2000),
    });
    expect(res.status).toBe(200);
  });

  it("ds.lane.pgReset", async () => {
    const { pgProxyUrl } = laneEnv();
    await setFault("pg", "reset");

    const client = new pg.Client({ connectionString: pgProxyUrl, connectionTimeoutMillis: 2000 });
    await expect(client.connect().then(() => client.query("SELECT 1"))).rejects.toThrow();
    try { await client.end(); } catch {}

    await setFault("pg", "pass");
    const okClient = new pg.Client({ connectionString: pgProxyUrl });
    await okClient.connect();
    const res = await okClient.query("SELECT 1 as num");
    expect(res.rows[0].num).toBe(1);
    await okClient.end();
  });

  it("ds.lane.pgDelay", async () => {
    const { pgProxyUrl } = laneEnv();
    await setFault("pg", "delay:200");

    const client = new pg.Client({ connectionString: pgProxyUrl });
    await client.connect();
    try {
      const start = Date.now();
      const res = await client.query("SELECT 1 as num");
      const elapsed = Date.now() - start;
      expect(res.rows[0].num).toBe(1);
      expect(elapsed).toBeGreaterThanOrEqual(180);
    } finally {
      await client.end();
      await setFault("pg", "pass");
    }
  });

  it("ds.lane.appsHealth", async () => {
    const { customerBase, partnersBase, healthToken, fsProxy } = laneEnv();
    if (customerBase) {
      const res = await fetch(`${customerBase}/api/health?verbose=1`, {
        headers: { "x-health-token": healthToken },
        signal: AbortSignal.timeout(3000),
      });
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json?.checks?.firestoreEmulator).toBe(fsProxy);
    }

    if (partnersBase) {
      const pRes = await fetch(`${partnersBase}/api/health`, {
        signal: AbortSignal.timeout(3000),
      });
      expect(pRes.status).toBe(200);
    }
  });
});
