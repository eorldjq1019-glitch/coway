import { describe, it, expect, afterEach } from "vitest";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { laneEnv } from "../lane/client.mjs";
import { createInboxReplayFs } from "../../../server/ds/replay/inboxReplayFs.js";
import { createFencedRunnerFs } from "../../../server/ds/replay/fenceFs.js";
import { readAbsentEffects, writeEffects, effectId } from "../../../server/ds/replay/effects.js";
import { DS_CONTROL_PATH } from "../../../server/ds/protocol.js";

const DEFAULT_FS_CONTROL = {
  n: 1, primary: "firestore", open: true, frozenAtUs: null, protocol: 1, rehearsal: null, switching: false,
};
const DEFAULT_HASH = "a".repeat(64);

describe("ds.replay.fs", () => {
  let appInstance = null;
  const createdDocs = new Set();

  function getDb() {
    const { fsProxy } = laneEnv();
    process.env.FIRESTORE_EMULATOR_HOST = fsProxy;
    if (!appInstance) appInstance = initializeApp({ projectId: "coway-2026" }, `lane-replay-${Date.now()}`);
    return getFirestore(appInstance);
  }

  afterEach(async () => {
    if (appInstance) {
      const db = getFirestore(appInstance);
      for (const p of createdDocs) {
        try { await db.doc(p).delete(); } catch {}
      }
      createdDocs.clear();
      try { await db.doc(DS_CONTROL_PATH).set(DEFAULT_FS_CONTROL); } catch {}
      try { await deleteApp(appInstance); } catch {}
      appInstance = null;
    }
  });

  async function seedDoc(db, path, data) {
    createdDocs.add(path);
    await db.doc(path).set(data);
  }

  it("ds.replay.fs.leaseSteal", async () => {
    const db = getDb();
    await db.doc(DS_CONTROL_PATH).set(DEFAULT_FS_CONTROL);
    const port = createInboxReplayFs(db);
    const rowId = `lane-steal-${Date.now()}`;
    await seedDoc(db, `dsInbox/${rowId}`, {
      id: rowId, kind: "lead", targetKey: rowId, status: "pending", claims: 0, leaseGen: 0,
      receivedAt: Timestamp.now(), payloadHash: DEFAULT_HASH,
    });

    const [c1, c2] = await Promise.all([
      port.claim({ id: rowId, owner: "w1", leaseMs: 60000, targetId: rowId }),
      port.claim({ id: rowId, owner: "w2", leaseMs: 60000, targetId: rowId }),
    ]);
    const claimedCount = [c1, c2].filter((r) => r.kind === "claimed").length;
    const lostCount = [c1, c2].filter((r) => r.kind === "lost").length;
    expect(claimedCount).toBe(1);
    expect(lostCount).toBe(1);
  }, 20000);

  it("ds.replay.fs.heartbeat", async () => {
    const db = getDb();
    const port = createInboxReplayFs(db);
    const rowId = `lane-hb-${Date.now()}`;
    await seedDoc(db, `dsInbox/${rowId}`, {
      id: rowId, kind: "lead", targetKey: rowId, status: "pending", claims: 0, leaseGen: 0,
      receivedAt: Timestamp.now(), payloadHash: DEFAULT_HASH,
    });

    const claim = await port.claim({ id: rowId, owner: "w-hb", leaseMs: 300, targetId: rowId });
    expect(claim.kind).toBe("claimed");

    // heartbeat 중지 후 lease 만료 대기 (350ms)
    await new Promise((resolve) => setTimeout(resolve, 350));
    const list = await port.listReplayable({ limit: 10 });
    expect(list.some((r) => r.id === rowId)).toBe(true);
  }, 20000);

  it("ds.replay.fs.crash6", async () => {
    const db = getDb();
    await db.doc(DS_CONTROL_PATH).set(DEFAULT_FS_CONTROL);
    const runner = createFencedRunnerFs(db);
    const port = createInboxReplayFs(db);
    const rowId = `lane-crash3-${Date.now()}`;
    createdDocs.add(`_dsFence/${rowId}`);
    createdDocs.add(`_dsApplied/${rowId}`);

    // ③ 펜스 트랜잭션 커밋 후 complete 전 크래시 시뮬레이션
    const res1 = await runner.run({ id: rowId, gen: 1, hash: DEFAULT_HASH }, async () => "value-ok");
    expect(res1.applied).toBe(true);

    // 재개: already_applied 로 대상 변경 없이 안전 완수
    const res2 = await runner.run({ id: rowId, gen: 2, hash: DEFAULT_HASH }, async () => "second-try");
    expect(res2.applied).toBe(false);
    expect(res2.reason).toBe("already_applied");
  }, 20000);

  it("ds.replay.fs.perTargetOrder", async () => {
    const db = getDb();
    const port = createInboxReplayFs(db);

    // a/z 20회 경합: 어떤 끼워넣기에서도 z 가 먼저 claimed 되는 일 0회
    for (let i = 0; i < 20; i++) {
      const target = `tgt-${i}-${Date.now()}`;
      createdDocs.add(`dsInboxHead/${target}`);
      const zId = `lane-z-${i}-${Date.now()}`;
      const aId = `lane-a-${i}-${Date.now()}`;
      createdDocs.add(`dsInbox/${zId}`);
      createdDocs.add(`dsInbox/${aId}`);
      const now = Timestamp.now();
      await seedDoc(db, `dsInbox/${zId}`, {
        id: zId, targetId: target, targetKey: target, status: "pending", receivedAt: now, claims: 0, leaseGen: 0,
      });
      await seedDoc(db, `dsInbox/${aId}`, {
        id: aId, targetId: target, targetKey: target, status: "pending", receivedAt: now, claims: 0, leaseGen: 0,
      });

      const [resZ, resA] = await Promise.all([
        port.claim({ id: zId, owner: "wZ", leaseMs: 30000, targetId: target }),
        port.claim({ id: aId, owner: "wA", leaseMs: 30000, targetId: target }),
      ]);
      expect(resZ.kind).not.toBe("claimed");
      expect(resA.kind).toBe("claimed");

      // 선행 aId 완료 처리
      await port.complete({ id: aId, owner: "wA", gen: resA.gen, outcome: { status: "done" } });

      // 선행 완료 후 후행 zId 정상 claim 가능
      const resZ2 = await port.claim({ id: zId, owner: "wZ", leaseMs: 30000, targetId: target });
      expect(resZ2.kind).toBe("claimed");
      await port.complete({ id: zId, owner: "wZ", gen: resZ2.gen, outcome: { status: "done" } });
    }
  }, 120000);

  it("ds.replay.fs.effectsOnce", async () => {
    const db = getDb();
    const eff = effectId("lead", `key-${Date.now()}`, "sms");
    const pathOf = (id) => db.doc(`laneEffects/${id}`);
    createdDocs.add(`laneEffects/${eff}`);

    const runWorker = async () => {
      await db.runTransaction(async (tx) => {
        const absent = await readAbsentEffects(tx, pathOf, [eff]);
        writeEffects(tx, pathOf, absent);
      });
    };

    // 두 작업자 동시 실행
    await Promise.all([runWorker(), runWorker()]);
    const snap = await db.doc(`laneEffects/${eff}`).get();
    expect(snap.exists).toBe(true);
  }, 20000);

  it("ds.replay.fs.resolveAudit", async () => {
    const db = getDb();
    const port = createInboxReplayFs(db);
    const target = `tgt-res-${Date.now()}`;
    const blkId = `lane-blk-${Date.now()}`;
    const waitId = `lane-wait-${Date.now()}`;

    await seedDoc(db, `dsInbox/${blkId}`, {
      id: blkId, targetId: target, targetKey: target, status: "conflict", receivedAt: Timestamp.now(), claims: 0, leaseGen: 0,
    });
    await seedDoc(db, `dsInbox/${waitId}`, {
      id: waitId, targetId: target, targetKey: target, status: "blocked_by_prior", receivedAt: Timestamp.now(), claims: 0, leaseGen: 0,
    });

    const res = await port.resolve({ id: blkId, resolution: "resolved", actor: "tester-lane", note: "fixed ok" });
    expect(res.released).toEqual([waitId]);

    const auditSnap = await db.collection("dsInboxAudit").where("inboxId", "==", blkId).get();
    expect(auditSnap.docs.length).toBe(1);
    createdDocs.add(`dsInboxAudit/${auditSnap.docs[0].id}`);
    expect(auditSnap.docs[0].data().actor).toBe("tester-lane");
  }, 20000);
});
