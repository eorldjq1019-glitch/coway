import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import pg from "pg";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { laneEnv, setFault } from "../lane/client.mjs";
import { submitWithInbox } from "../../../server/ds/inboxSubmit.js";
import { DsKeyReusedError } from "../../../server/ds/inboxTypes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe("ds.inbox", () => {
  let directApp = null;

  beforeAll(async () => {
    const { pgDirectUrl } = laneEnv();
    const u = new URL(pgDirectUrl);
    if (u.hostname !== "127.0.0.1" && u.hostname !== "localhost") {
      throw new Error("pgDirectUrl must be localhost or 127.0.0.1");
    }
    const sqlPath = path.resolve(__dirname, "../../../server/ds/inbox.sql");
    const sql = fs.readFileSync(sqlPath, "utf-8");
    const client = new pg.Client({ connectionString: pgDirectUrl });
    await client.connect();
    try { await client.query(sql); } finally { await client.end().catch(() => {}); }
  });

  afterEach(async () => {
    try { await setFault("fs", "pass"); } catch {}
    try { await setFault("pg", "pass"); } catch {}
    if (directApp) { try { await deleteApp(directApp); } catch {} directApp = null; }
    const { pgDirectUrl } = laneEnv();
    const client = new pg.Client({ connectionString: pgDirectUrl });
    try {
      await client.connect();
      await client.query("DELETE FROM ds.inbox WHERE kind = 'lead';");
    } finally {
      await client.end().catch(() => {});
    }
  });

  function getPgClient() {
    const { pgDirectUrl } = laneEnv();
    const client = new pg.Client({ connectionString: pgDirectUrl });
    let connected = false;
    return {
      async query(text, values) {
        if (!connected) { await client.connect(); connected = true; }
        return await client.query(text, values);
      },
    };
  }

  it("ds.inbox.hang", async () => {
    const { fsProxy } = laneEnv();
    await setFault("fs", "hang");
    const start = Date.now();
    const ack = await submitWithInbox(
      {
        side: "pg", pg: getPgClient(), encrypt: (s) => `enc:${s}`,
        primary: async () => {
          await fetch(`http://${fsProxy}/v1/projects/coway-2026/databases/(default)/documents/laneLeads/hang-test`);
          return { receivedAt: new Date().toISOString() };
        },
      },
      { key: "11111111-1111-4111-8111-111111111111", kind: "lead", body: { name: "Hang" } }
    );
    const elapsed = Date.now() - start;
    expect(ack.mode).toBe("inbox");
    expect(elapsed).toBeGreaterThanOrEqual(4000);
    expect(elapsed).toBeLessThanOrEqual(6000);
  }, 20000);

  it("ds.inbox.reset", async () => {
    const { fsProxy } = laneEnv();
    await setFault("fs", "reset");
    const start = Date.now();
    const ack = await submitWithInbox(
      {
        side: "pg", pg: getPgClient(), encrypt: (s) => `enc:${s}`,
        primary: async () => {
          await fetch(`http://${fsProxy}/v1/projects/coway-2026/databases/(default)/documents/laneLeads/reset-test`);
          return { receivedAt: new Date().toISOString() };
        },
      },
      { key: "22222222-2222-4222-8222-222222222222", kind: "lead", body: { name: "Reset" } }
    );
    expect(ack.mode).toBe("inbox");
    expect(Date.now() - start).toBeLessThan(2000);
  });

  it("ds.inbox.unclassifiedError", async () => {
    const pgClient = getPgClient();
    const ack1 = await submitWithInbox(
      {
        side: "pg", pg: pgClient, encrypt: (s) => `enc:${s}`,
        primary: async () => { throw { code: 13, message: "gRPC internal error" }; },
      },
      { key: "33333333-3333-4333-8333-333333333333", kind: "lead", body: { name: "Err1" } }
    );
    expect(ack1.mode).toBe("inbox");
    const ack2 = await submitWithInbox(
      {
        side: "pg", pg: pgClient, encrypt: (s) => `enc:${s}`,
        primary: async () => { throw new Error("x"); },
      },
      { key: "44444444-4444-4444-8444-444444444444", kind: "lead", body: { name: "Err2" } }
    );
    expect(ack2.mode).toBe("inbox");
  });

  it("ds.inbox.unknownOutcome", async () => {
    const { fsProxy, fsDirect } = laneEnv();
    await setFault("fs", "delay:6000");
    process.env.FIRESTORE_EMULATOR_HOST = fsDirect;
    directApp = initializeApp({ projectId: "coway-2026" }, `unknown-direct-${Date.now()}`);
    const directDb = getFirestore(directApp);
    const key = "55555555-5555-4555-8555-555555555555";
    const body = { name: "Unknown" };

    const ack = await submitWithInbox(
      {
        side: "pg", pg: getPgClient(), encrypt: (s) => `enc:${s}`,
        primary: async ({ payloadHash }) => {
          await fetch(`http://${fsProxy}/v1/projects/coway-2026/databases/(default)/documents/laneLeads/unknown-test`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ fields: { sourcePayloadHash: { stringValue: payloadHash } } }),
          });
          return { receivedAt: new Date().toISOString() };
        },
      },
      { key, kind: "lead", body }
    );
    expect(ack.mode).toBe("inbox");
    await new Promise((r) => setTimeout(r, 3500));
    const snap = await directDb.doc("laneLeads/unknown-test").get();
    expect(snap.exists).toBe(true);
    const { pgDirectUrl } = laneEnv();
    const pgDirect = new pg.Client({ connectionString: pgDirectUrl });
    await pgDirect.connect();
    try {
      const q = await pgDirect.query("SELECT payload_hash FROM ds.inbox WHERE id = $1;", [key]);
      expect(q.rows[0]?.payload_hash).toBe(snap.data()?.sourcePayloadHash);
    } finally {
      await pgDirect.end().catch(() => {});
    }
  }, 20000);

  it("ds.inbox.sameKeyDiffBody", async () => {
    const key = "66666666-6666-4666-8666-666666666666";
    const pgClient = getPgClient();
    const ack1 = await submitWithInbox(
      {
        side: "pg", pg: pgClient, encrypt: (s) => `enc:${s}`,
        primary: async () => { throw new Error("outage"); },
      },
      { key, kind: "lead", body: { v: 1 } }
    );
    expect(ack1.mode).toBe("inbox");
    await expect(
      submitWithInbox(
        {
          side: "pg", pg: pgClient, encrypt: (s) => `enc:${s}`,
          primary: async () => { throw new Error("outage"); },
        },
        { key, kind: "lead", body: { v: 2 } }
      )
    ).rejects.toThrow(DsKeyReusedError);
  });
});
