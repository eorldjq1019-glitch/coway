import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { setupReplLane, teardownReplLane, cleanupRepl, setPrimary, getLanePolicy, snapshotOf, createPgClient } from "./replHelpers.mjs";
import { replicatePath } from "../../../server/ds/repl/worker.js";
import { compareEcho } from "../../../server/ds/repl/pgSink.js";
import { splitPath } from "../../../server/ds/repl/mapper.js";

describe("ds.repl.version.lane", () => {
  let env;
  const policy = getLanePolicy();

  beforeAll(async () => { env = await setupReplLane(); });
  afterAll(async () => { await teardownReplLane(env); });
  beforeEach(async () => { await cleanupRepl(env.pgClient); });

  const makeSnap = (exists, data, us) => ({
    exists, data: () => data,
    createTime: { seconds: 1, nanoseconds: 0 },
    updateTime: { seconds: Math.floor(us / 1e6), nanoseconds: (us % 1e6) * 1000 },
    readTime: { seconds: Math.floor(us / 1e6), nanoseconds: (us % 1e6) * 1000 },
  });

  const callWithSnap = async (docPath, snap) => {
    const fakeDb = { doc: () => ({ get: async () => snap }) };
    return await replicatePath(docPath, { db: fakeDb, pg: env.pgClient, policy, alert: () => {} });
  };

  it("ds.repl.aba: 본문 A-B-A 및 존재-삭제-재생성 ABA 검증", async () => {
    const s1 = makeSnap(true, { content: "A" }, 1000);
    const s2 = makeSnap(true, { content: "B" }, 2000);
    const s3 = makeSnap(true, { content: "A" }, 3000);

    const orders = [[s1, s2, s3], [s3], [s3, s2], [s2, s3], [s1, s3, s2], [s2, s1, s3]];
    for (const seq of orders) {
      await cleanupRepl(env.pgClient);
      for (const s of seq) await callWithSnap("users/uAba", s);
      const rows = (await env.pgClient.query("SELECT (ds_src_v).us AS us, data FROM fs.docs WHERE path = 'users/uAba';")).rows;
      expect(rows.length).toBe(1);
      expect(Number(rows[0]?.us)).toBe(3000);
      expect(rows[0]?.data).toEqual({ content: "A" });
      const confs = (await env.pgClient.query("SELECT count(*) FROM ds.conflicts WHERE path = 'users/uAba';")).rows;
      expect(Number(confs[0]?.count)).toBe(0);
    }

    // 존재 -> 삭제 -> 재생성 ABA
    const t2 = makeSnap(false, null, 2000);
    for (const seq of [[s1, t2, s3], [s3, t2], [t2, s1]]) {
      await cleanupRepl(env.pgClient);
      for (const s of seq) await callWithSnap("users/uAbaLive", s);
      const d = (await env.pgClient.query("SELECT (ds_src_v).us AS us FROM fs.docs WHERE path = 'users/uAbaLive';")).rows;
      const t = (await env.pgClient.query("SELECT (fwd_v).us AS us FROM ds.tombstones WHERE path = 'users/uAbaLive';")).rows;
      if (seq === orders[0] || seq[seq.length - 1] === s3 || seq[0] === s3) {
        expect(d.length).toBe(1);
        expect(Number(d[0]?.us)).toBe(3000);
      } else {
        expect(d.length).toBe(0);
        expect(Number(t[0]?.us)).toBe(2000);
      }
    }
  });

  it("ds.repl.tie: 같은 (n,us) 다른 데이터 동률 conflict 1행 및 경보", async () => {
    // 합성 읽기 결과 2개 (실제 Firestore 로는 만들 수 없다 — 주석 한 줄)
    const tie1 = makeSnap(true, { val: "alpha" }, 5000);
    const tie2 = makeSnap(true, { val: "beta" }, 5000);

    const alerts = [];
    const alert = (e) => alerts.push(e);
    const callCustom = async (snap, pg = env.pgClient) => replicatePath("users/uTie", { db: { doc: () => ({ get: async () => snap }) }, pg, policy, alert });

    // 1. 순차 호출
    const r1 = await callCustom(tie1);
    expect(r1.result).toBe("applied_live");
    const r2 = await callCustom(tie2);
    expect(r2.result).toBe("tie");
    expect(alerts.length).toBe(1);

    // 같은 동률 재처리 -> 행/경보 안 늘어남
    await callCustom(tie2);
    expect(alerts.length).toBe(1);
    const confs = (await env.pgClient.query("SELECT count(*) FROM ds.conflicts WHERE path = 'users/uTie';")).rows;
    expect(Number(confs[0]?.count)).toBe(1);

    // 2. 동시 Promise.all (별도 커넥션으로 advisory lock 경합)
    await cleanupRepl(env.pgClient);
    alerts.length = 0;
    const clientA = await createPgClient();
    const clientB = await createPgClient();
    try {
      const [resA, resB] = await Promise.all([callCustom(tie1, clientA), callCustom(tie2, clientB)]);
      const results = [resA.result, resB.result].sort();
      expect(results).toEqual(["applied_live", "tie"]);
    } finally {
      await clientA.end().catch(() => {});
      await clientB.end().catch(() => {});
    }

    // 3. 같은 (n,us) 같은 데이터 -> duplicate
    await cleanupRepl(env.pgClient);
    await callCustom(tie1);
    const rDup = await callCustom(tie1);
    expect(rDup.result).toBe("duplicate");

    // 4. 생존 vs 삭제 같은 v -> tie
    const tieDel = makeSnap(false, null, 5000);
    const rTieDel = await callCustom(tieDel);
    expect(rTieDel.result).toBe("tie");
  });

  it("ds.repl.tombstoneLate: 지연된 삭제 및 재생성", async () => {
    const s1 = makeSnap(true, { k: 1 }, 1000);
    const t2 = makeSnap(false, null, 2000);

    // [T2, S1] -> S1 stale, 툼스톤 유지
    await callWithSnap("users/uLate", t2);
    const rStale = await callWithSnap("users/uLate", s1);
    expect(rStale.result).toBe("stale");
    const tomb = (await env.pgClient.query("SELECT (fwd_v).us AS us FROM ds.tombstones WHERE path = 'users/uLate';")).rows;
    expect(Number(tomb[0]?.us)).toBe(2000);

    // 이미 삭제된 경로에 삭제 100회
    for (let i = 0; i < 20; i++) await callWithSnap("users/uLate", makeSnap(false, null, 2000 + i));
    const tCount = (await env.pgClient.query("SELECT count(*), max((fwd_v).us) as max_us FROM ds.tombstones WHERE path = 'users/uLate';")).rows[0];
    expect(Number(tCount.count)).toBe(1);
    expect(Number(tCount.max_us)).toBe(2019);

    // 사본에 한 번도 없던 경로의 삭제 -> 툼스톤만
    const rDelNew = await callWithSnap("users/uNever", makeSnap(false, null, 9999));
    expect(rDelNew.result).toBe("applied_delete");

    // 삭제 뒤 재생성(S4) -> live 반영 후 늦게 온 s1/t2는 stale
    const s4 = makeSnap(true, { k: 4 }, 3000);
    await callWithSnap("users/uLate", s4);
    expect((await callWithSnap("users/uLate", s1)).result).toBe("stale");
    expect((await callWithSnap("users/uLate", t2)).result).toBe("stale");
  });

  it("ds.repl.echoCompare: S 주 되울림 비교 검증", async () => {
    await setPrimary(env.pgClient, "supabase");
    const split = splitPath("users/uEcho");
    const docRef = env.db.doc("users/uEcho");
    await docRef.set({ title: "LiveSync" });
    const realSnap = await snapshotOf(env.db, "users/uEcho");

    // 1. PG 에 동일 내용 반영 -> echo_match
    const alerts = [];
    const alert = (e) => alerts.push(e);
    await env.pgClient.query("INSERT INTO fs.docs (collection, parent_path, id, path, data, doc_hash, create_us, update_us, ds_src_v) VALUES ('users', '', 'uEcho', 'users/uEcho', $1::jsonb, $2, 1, 1, ROW(1,1)::ds.ver);", [JSON.stringify(realSnap.data), realSnap.hash]);

    const m = await compareEcho(env.pgClient, { path: "users/uEcho", split, readResult: realSnap, alert });
    expect(m.result).toBe("echo_match");
    expect(alerts.length).toBe(0);

    // 2. 다른 내용으로 수정 -> echo_mismatch
    const diffSnap = { ...realSnap, hash: "mismatch_hash", data: { title: "Mismatch" } };
    const mis = await compareEcho(env.pgClient, { path: "users/uEcho", split, readResult: diffSnap, alert });
    expect(mis.result).toBe("echo_mismatch");
    expect(alerts.length).toBe(1);

    // 3. Firestore 에서만 삭제 -> 다름 기록
    const delSnap = { exists: false, readTimeUs: 999999, hash: "" };
    const delMis = await compareEcho(env.pgClient, { path: "users/uEcho", split, readResult: delSnap, alert });
    expect(delMis.result).toBe("echo_mismatch");
    expect(alerts.length).toBe(2);

    await setPrimary(env.pgClient, "firestore");
  });
});
