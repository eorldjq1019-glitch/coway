import { describe, it, expect, afterEach } from "vitest";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { laneEnv } from "../lane/client.mjs";
import { runMigration } from "../migrate-auth-secrets.mjs";
import { getDsPolicy } from "../../db/ds-policy.mjs";

describe("ds.privacy.authSecrets", () => {
  let app = null, db = null;
  const testIds = ["lane-user-b", "lane-user-e", "lane-user-h", "lane-user-pending"];

  afterEach(async () => {
    if (db) {
      for (const id of testIds) {
        await db.collection("users").doc(id).delete().catch(() => {});
        await db.collection("authSecrets").doc(id).delete().catch(() => {});
      }
    }
    if (app) {
      await deleteApp(app).catch(() => {});
      app = null;
      db = null;
    }
  });

  it("ds.privacy.authSecretsMigrate", async () => {
    const { fsDirect } = laneEnv();
    const origHost = process.env.FIRESTORE_EMULATOR_HOST;
    process.env.FIRESTORE_EMULATOR_HOST = fsDirect;

    app = initializeApp({ projectId: "coway-2026" }, `lane-authSecrets-${Date.now()}`);
    db = getFirestore(app);

    // 1. 옛 사용자 4명 심기: (b) enabled:true, (e) mfa:null, (h) mfaEnabled:false + enabled:true, pending: enabled:false
    await db.collection("users").doc("lane-user-b").set({
      openId: "lane-user-b", name: "User B",
      mfa: { enabled: true, secretEnc: { cipherText: "enc_b", iv: "iv_b", authTag: "at_b" }, backupCodeHashes: ["h_b1", "h_b2"] },
    });
    await db.collection("users").doc("lane-user-e").set({
      openId: "lane-user-e", name: "User E", mfa: null,
    });
    await db.collection("users").doc("lane-user-h").set({
      openId: "lane-user-h", name: "User H", mfaEnabled: false,
      mfa: { enabled: true, secretEnc: { cipherText: "enc_h", iv: "iv_h", authTag: "at_h" }, backupCodeHashes: ["h_h1"] },
    });
    await db.collection("users").doc("lane-user-pending").set({
      openId: "lane-user-pending", name: "User Pending",
      mfa: { enabled: false, secretEnc: { cipherText: "enc_p", iv: "iv_p", authTag: "at_p" }, backupCodeHashes: ["h_p1"] },
    });

    // 2. dry-run 건수 확인
    const dry = await runMigration({ apply: false, db, silent: true });
    expect(dry.toMigrate).toBe(3);
    expect(dry.migrated).toBe(0);

    // 3. --apply 실행
    const applied = await runMigration({ apply: true, db, silent: true });
    expect(applied.migrated).toBe(3);

    // 4. users 문서에서 mfa 키 0건 확인 및 mfaEnabled 단언
    for (const id of testIds) {
      const uSnap = await db.collection("users").doc(id).get();
      expect(uSnap.data()?.mfa).toBeUndefined();
    }
    const hUser = await db.collection("users").doc("lane-user-h").get();
    expect(hUser.data()?.mfaEnabled).toBe(true);
    const pUser = await db.collection("users").doc("lane-user-pending").get();
    expect(pUser.data()?.mfaEnabled).toBe(false);

    // 5. authSecrets 3건(null 제외), (h)는 active, 대기는 pending
    const secE = await db.collection("authSecrets").doc("lane-user-e").get();
    expect(secE.exists).toBe(false);

    const secB = await db.collection("authSecrets").doc("lane-user-b").get();
    expect(secB.exists).toBe(true);
    expect(secB.data()?.active).toBeDefined();

    const secH = await db.collection("authSecrets").doc("lane-user-h").get();
    expect(secH.exists).toBe(true);
    expect(secH.data()?.active).toBeDefined();
    expect(secH.data()?.pending).toBeNull();

    const secP = await db.collection("authSecrets").doc("lane-user-pending").get();
    expect(secP.exists).toBe(true);
    expect(secP.data()?.active).toBeNull();
    expect(secP.data()?.pending).toBeDefined();

    // 6. 재실행 0건 (멱등성)
    const rerun = await runMigration({ apply: true, db, silent: true });
    expect(rerun.toMigrate).toBe(0);
    expect(rerun.migrated).toBe(0);

    process.env.FIRESTORE_EMULATOR_HOST = origHost;
  });

  it("ds.privacy.authSecretsNotReplicated", () => {
    laneEnv();
    const policy = getDsPolicy();
    expect(policy.authSecrets?.copy).toBe("exclude");
    expect(policy.users?.excludeFields).toContain("mfa");
    // 복제 단계 전이라 정책 단언, DS8 이후 실제 사본 검사로 확장
  });
});
