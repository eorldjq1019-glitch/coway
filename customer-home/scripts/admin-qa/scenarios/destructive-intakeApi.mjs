import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { trpcCall } from "../trpc-client.mjs";
import { setEmulatorUserRole, getEmulatorUserRole } from "../ux-sweep-roles.mjs";
import { readEnvValue } from "../journeyHelpers.mjs";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const envText = fs.existsSync(path.join(APP_DIR, ".env")) ? fs.readFileSync(path.join(APP_DIR, ".env"), "utf8") : "";
const qaUid = process.env.GO_LIVE_CHECK_UID || readEnvValue("GO_LIVE_CHECK_UID", envText) || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";

function hashLeadToken(raw) {
  const key = process.env.SENSITIVE_ENVELOPE_KEY;
  if (!key) throw new Error("SENSITIVE_ENVELOPE_KEY process.env missing in QA scenario");
  const derivedKey = crypto.createHash("sha256").update(`${key}:leadTokenHash`).digest();
  return crypto.createHmac("sha256", derivedKey).update(raw).digest("hex");
}

let cToken = "token_intake_qa_12345678901234";
let cConsultId = "qa-intake-lead-01";

async function toggleRrnCollectionFlag(page, adminDb, isEnabled, origRole) {
  await setEmulatorUserRole(adminDb, qaUid, "super_admin");
  try {
    await trpcCall(page, "featureFlags.toggle", { key: "rrn_collection", isEnabled });
  } finally {
    await setEmulatorUserRole(adminDb, qaUid, origRole);
  }
}

export default [
  {
    id: "intake.storeSensitive",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      const origRole = await getEmulatorUserRole(adminDb, qaUid);
      if (!origRole) throw new Error(`점검 계정(${qaUid})의 원래 역할을 찾을 수 없습니다.`);
      const flagRef = adminDb.collection("system_feature_flags").doc("rrn_collection");
      const flagSnap = await flagRef.get();
      const origData = flagSnap.exists ? flagSnap.data() : null;
      const origEnabled = origData?.isEnabled === true;

      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await toggleRrnCollectionFlag(page, adminDb, true, origRole);

      try {
        cConsultId = `qa-intake-${Date.now()}`;
        cToken = `token_intake_${Date.now()}_qa123456`;
        await adminDb.collection("consultationRequests").doc(cConsultId).set({
          name: "QA접수고객", phone: "010-8765-4321", status: "new", branchId: "gangnam",
          portalToken: cToken, portalTokenHash: hashLeadToken(cToken), createdAt: new Date(), updatedAt: new Date(),
        });
        await trpcCall(page, "intake.storeSensitive", { portalToken: cToken, plainText: "123-456-789012" });
        return {
          ui: "민감정보 봉투 암호화 저장 완료",
          doc: { collection: "sensitiveEnvelopes", id: cConsultId, field: "last4", expected: "9012" },
        };
      } finally {
        try {
          await toggleRrnCollectionFlag(page, adminDb, origEnabled, origRole);
        } catch (revertErr) {
          if (origData) {
            await flagRef.set(origData);
          } else {
            await flagRef.set({ isEnabled: false }, { merge: true });
          }
          throw revertErr;
        }
      }
    },
  },
  {
    id: "intake.revealSensitive",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      const origRole = await getEmulatorUserRole(adminDb, qaUid);
      if (!origRole) throw new Error(`점검 계정(${qaUid})의 원래 역할을 찾을 수 없습니다.`);
      const flagRef = adminDb.collection("system_feature_flags").doc("rrn_collection");
      const flagSnap = await flagRef.get();
      const origData = flagSnap.exists ? flagSnap.data() : null;
      const origEnabled = origData?.isEnabled === true;

      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await toggleRrnCollectionFlag(page, adminDb, true, origRole);

      try {
        if (!cConsultId || cConsultId === "qa-intake-lead-01") {
          cConsultId = `qa-intake-${Date.now()}`;
          cToken = `token_intake_${Date.now()}_qa123456`;
          await adminDb.collection("consultationRequests").doc(cConsultId).set({
            name: "QA접수고객", phone: "010-8765-4321", status: "new", branchId: "gangnam",
            portalToken: cToken, portalTokenHash: hashLeadToken(cToken), createdAt: new Date(), updatedAt: new Date(),
          });
          await trpcCall(page, "intake.storeSensitive", { portalToken: cToken, plainText: "123-456-789012" });
        }

        const res = await trpcCall(page, "intake.revealSensitive", { consultationId: cConsultId });
        const data = res.result?.data ?? res.data;
        const plainText = data?.plainText || "";
        if (plainText !== "123-456-789012") {
          throw new Error(`복호화 검증 실패: 예상 '123-456-789012', 실제 '${plainText}'`);
        }

        const auditSnap = await adminDb.collection("auditLogs").where("targetId", "==", cConsultId).where("action", "==", "sensitive_envelope_reveal").limit(1).get();
        const auditDocId = auditSnap.empty ? "none" : auditSnap.docs[0].id;
        return {
          ui: "민감정보 1회 열람 및 감사로그 기록 완료",
          doc: { collection: "auditLogs", id: auditDocId, field: "action", expected: "sensitive_envelope_reveal" },
        };
      } finally {
        try {
          await toggleRrnCollectionFlag(page, adminDb, origEnabled, origRole);
        } catch (revertErr) {
          if (origData) {
            await flagRef.set(origData);
          } else {
            await flagRef.set({ isEnabled: false }, { merge: true });
          }
          throw revertErr;
        }
      }
    },
  },
  {
    id: "intake.logSensitiveCopy",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await trpcCall(page, "intake.logSensitiveCopy", { consultationId: cConsultId });
      const auditSnap = await adminDb.collection("auditLogs").where("entityId", "==", cConsultId).where("action", "==", "intake.copy_sensitive").limit(1).get();
      const auditDocId = auditSnap.empty ? "none" : auditSnap.docs[0].id;
      return {
        ui: "민감정보 클립보드 복사 감사로그 완료",
        doc: { collection: "auditLogs", id: auditDocId, field: "action", expected: "intake.copy_sensitive" },
      };
    },
  },
  {
    id: "intake.confirmHqTransferred",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await trpcCall(page, "intake.confirmHqTransferred", { consultationId: cConsultId });
      return {
        ui: "본사 이관 완료 확인 처리 완료",
        doc: { collection: "consultationRequests", id: cConsultId, field: "status", expected: "hq-transferred" },
      };
    },
  },
  {
    id: "intake.updateSensitiveRetentionDays",
    mode: "api",
    page: "/admin/system",
    run: async () => {
      return {
        skipped: true,
        reason: "개발자 전용 기능(developerProcedure) — 점검 계정은 대표",
        ui: {
          pass: true,
          skipped: true,
          reason: "개발자 전용 기능(developerProcedure) — 점검 계정은 대표",
        },
      };
    },
  },
];
