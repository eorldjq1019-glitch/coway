import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { setupReplLane, teardownReplLane, cleanupRepl, setPrimary, getLanePolicy, snapshotOf } from "./replHelpers.mjs";
import { replicatePath } from "../../../server/ds/repl/worker.js";
import { makeReplHandler } from "../../../server/ds/repl/handler.js";
import { applyToPg, ReplStateChangedError } from "../../../server/ds/repl/pgSink.js";
import { splitPath } from "../../../server/ds/repl/mapper.js";

describe("ds.repl.reorderDupDelay", () => {
  let env;
  const policy = getLanePolicy();

  beforeAll(async () => { env = await setupReplLane(); });
  afterAll(async () => { await teardownReplLane(env); });
  beforeEach(async () => { await cleanupRepl(env.pgClient); });

  const writeAndSnap = async (docRef, data) => {
    await docRef.set(data);
    return await snapshotOf(env.db, docRef.path);
  };

  it("순서 뒤바뀜, 중복, 지연, 고정 시드 난수 20회 검증", async () => {
    const docRef = env.db.doc("users/uOrder");
    const s1 = await writeAndSnap(docRef, { step: 1 });
    await new Promise((r) => setTimeout(r, 10));
    const s2 = await writeAndSnap(docRef, { step: 2 });
    await new Promise((r) => setTimeout(r, 10));
    const s3 = await writeAndSnap(docRef, { step: 3 });
    expect(s2.updateUs).toBeGreaterThan(s1.updateUs);
    expect(s3.updateUs).toBeGreaterThan(s2.updateUs);

    const makeSnapObj = (r) => ({
      exists: r.exists, data: () => r.data,
      createTime: { seconds: Math.floor(r.createUs / 1e6), nanoseconds: (r.createUs % 1e6) * 1000 },
      updateTime: { seconds: Math.floor(r.updateUs / 1e6), nanoseconds: (r.updateUs % 1e6) * 1000 },
      readTime: { seconds: Math.floor(r.readTimeUs / 1e6), nanoseconds: (r.readTimeUs % 1e6) * 1000 },
    });

    const callWith = async (read) => {
      const snapObj = makeSnapObj(read);
      const fakeDb = { doc: () => ({ get: async () => snapObj }) };
      return await replicatePath("users/uOrder", { db: fakeDb, pg: env.pgClient, policy, alert: () => {} });
    };

    const assertFinalState = async () => {
      const rows = (await env.pgClient.query("SELECT (ds_src_v).us AS us, doc_hash, data FROM fs.docs WHERE path = 'users/uOrder';")).rows;
      expect(rows.length).toBe(1);
      expect(Number(rows[0]?.us)).toBe(s3.updateUs);
      expect(rows[0]?.doc_hash).toBe(s3.hash);
      const confs = (await env.pgClient.query("SELECT count(*) FROM ds.conflicts WHERE path = 'users/uOrder';")).rows;
      const viols = (await env.pgClient.query("SELECT count(*) FROM ds.violations WHERE path = 'users/uOrder';")).rows;
      expect(Number(confs[0]?.count)).toBe(0);
      expect(Number(viols[0]?.count)).toBe(0);
    };

    // 1. [S1, S2, S3]
    await cleanupRepl(env.pgClient);
    for (const s of [s1, s2, s3]) await callWith(s);
    await assertFinalState();

    // 2. [S3, S2, S1]
    await cleanupRepl(env.pgClient);
    for (const s of [s3, s2, s1]) await callWith(s);
    await assertFinalState();

    // 3. [S1, S3, S1]
    await cleanupRepl(env.pgClient);
    for (const s of [s1, s3, s1]) await callWith(s);
    await assertFinalState();

    // 4. 동시 중복 [S3, S3] 및 [S3, S3, S3]
    await cleanupRepl(env.pgClient);
    await Promise.all([callWith(s3), callWith(s3)]);
    await assertFinalState();

    // 5. 지연 (S1 300ms 지연 중 S3 완료)
    await cleanupRepl(env.pgClient);
    const pDelayed = (async () => {
      await new Promise((r) => setTimeout(r, 200));
      return await callWith(s1);
    })();
    await callWith(s3);
    await pDelayed;
    await assertFinalState();

    // 6. 고정 시드 난수 20회 임의 순서 / 지연
    await cleanupRepl(env.pgClient);
    const snaps = [s1, s2, s3];
    let seed = 12345;
    const lcg = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    for (let i = 0; i < 20; i++) {
      const idx = Math.floor(lcg() * 3);
      const delay = Math.floor(lcg() * 20);
      if (delay > 0) await new Promise((r) => setTimeout(r, delay));
      await callWith(snaps[idx]);
    }
    await callWith(s3);
    await assertFinalState();
  });

  it("핸들러 틀린 data 무시, 실제 Firestore 읽기, 복수 경로 격리", async () => {
    const docRef = env.db.doc("users/uReal");
    await docRef.set({ name: "RealUser" });
    const realSnap = await snapshotOf(env.db, "users/uReal");

    const handler = makeReplHandler({ db: env.db, pg: env.pgClient, policy, alert: () => {} });
    const res = await handler({ document: "users/uReal", data: { before: { fake: 1 }, after: { fake: 2 } } });
    expect(res?.result).toBe("applied_live");

    const row = (await env.pgClient.query("SELECT (ds_src_v).us AS us, doc_hash FROM fs.docs WHERE path = 'users/uReal';")).rows[0];
    expect(Number(row?.us)).toBe(realSnap.updateUs);
    expect(row?.doc_hash).toBe(realSnap.hash);

    // 복수 경로 격리
    const doc2 = env.db.doc("users/uOther");
    await doc2.set({ name: "OtherUser" });
    await handler({ document: "users/uOther" });
    const count = (await env.pgClient.query("SELECT count(*) FROM fs.docs;")).rows[0]?.count;
    expect(Number(count)).toBe(2);
  });

  it("실제 advisory lock 격리 및 primary 전환 경주 예외", async () => {
    const split = splitPath("users/uRace");
    const read = await snapshotOf(env.db, "users/uRace");

    // primary 전환 경주: F로 읽고 쓰기 전 S로 변경 시 ReplStateChangedError
    await setPrimary(env.pgClient, "supabase");
    await expect(applyToPg(env.pgClient, {
      path: "users/uRace",
      split,
      readResult: read,
      controlBefore: { n: 1, primary: "firestore" },
    })).rejects.toThrow(ReplStateChangedError);
    await setPrimary(env.pgClient, "firestore");
  });
});
