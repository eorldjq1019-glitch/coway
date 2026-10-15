import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { trpcCall } from "../trpc-client.mjs";
import { setEmulatorUserRole } from "../ux-sweep-roles.mjs";
import { startPartnersServer } from "../partnersServer.mjs";
import {
  uniquePhone, uniqueContractNo, kstToday, kstYearMonth, readEnvValue,
  findConsultationByPhone, DEFAULT_COMMISSION_TABLE, fillAndSubmitApply,
  ensureAdminOrigin, submitQuickConsult,
} from "../journeyHelpers.mjs";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const envText = fs.existsSync(path.join(APP_DIR, ".env")) ? fs.readFileSync(path.join(APP_DIR, ".env"), "utf8") : "";
const qaUid = process.env.GO_LIVE_CHECK_UID || readEnvValue("GO_LIVE_CHECK_UID", envText) || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
const cronSecret = process.env.CRON_SECRET || readEnvValue("CRON_SECRET", envText);

let partnersProcess = null;
let autoPhone = null, autoConsultId = null, autoCode = null, manualPhone = null, manualConsultId = null, customerPhone = null, customerConsultId = null;
let failedPrior = false;
let customerPage = null;

const ALL_STEPS = [
  {
    id: "journey.01.setup",
    mode: "api",
    page: "/admin",
    run: async ({ page, adminDb, base }) => {
      await ensureAdminOrigin(page, base);
      await setEmulatorUserRole(adminDb, qaUid, "super_admin");
      let isUp = false;
      try {
        const res = await fetch("http://localhost:3021/apply");
        if (res.ok) isUp = true;
      } catch {}
      if (!isUp) {
        partnersProcess = await startPartnersServer({
          appDir: path.resolve(APP_DIR, "../partners-recruiting"),
          emulatorHost: process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080",
          port: 3021,
        });
      }
      await adminDb.collection("system_feature_flags").doc("payout_settlement").set({ key: "payout_settlement", isEnabled: true, updatedAt: new Date() }, { merge: true });
      await trpcCall(page, "featureFlags.toggle", { key: "partner_code_auto_issue", isEnabled: true });
      return { ui: "자동 발급 스위치 ON 및 준비 완료", doc: { collection: "system_feature_flags", id: "partner_code_auto_issue", field: "isEnabled", expected: true } };
    },
  },
  {
    id: "journey.02.apply.auto",
    mode: "ui",
    page: "/admin",
    run: async ({ page, adminDb }) => {
      const stepStart = new Date();
      autoPhone = uniquePhone("auto-" + Date.now());
      const submitRes = await fillAndSubmitApply(page, "여정자동", autoPhone);
      const doc = await findConsultationByPhone(adminDb, autoPhone, 15, stepStart);
      if (!doc) throw new Error(`자동 발급 대상 가입 문서 생성 실패 (status: ${submitRes?.status})`);
      autoConsultId = doc.id;
      return { ui: `가입 완료 (${autoConsultId}) status:${submitRes?.status}`, doc: { collection: "consultationRequests", id: autoConsultId, field: "partnerApprovalStatus", expected: "pending" } };
    },
  },
  {
    id: "journey.03.autoissue",
    mode: "api",
    page: "/admin",
    run: async ({ adminDb, base }) => {
      await fetch(`${base}/api/cron/run-publications`, { method: "POST", headers: { Authorization: `Bearer ${cronSecret}` } });
      let docSnap;
      for (let i = 0; i < 15; i++) {
        docSnap = await adminDb.collection("consultationRequests").doc(autoConsultId).get();
        if (docSnap.data()?.issuedReferralCode) break;
        await new Promise((r) => setTimeout(r, 600));
      }
      autoCode = docSnap.data()?.issuedReferralCode;
      if (!autoCode || !/^CW[0-9A-Z]{6}$/.test(autoCode)) throw new Error(`유효한 추천코드 발급 실패: ${autoCode}`);
      return { ui: `자동 코드 발급: ${autoCode}`, doc: { collection: "referralCodes", id: autoCode, field: "enabled", expected: true } };
    },
  },
  {
    id: "journey.04.apply.manual",
    mode: "ui",
    page: "/admin",
    run: async ({ page, adminDb, base }) => {
      await ensureAdminOrigin(page, base);
      const stepStart = new Date();
      await trpcCall(page, "featureFlags.toggle", { key: "partner_code_auto_issue", isEnabled: false });
      manualPhone = uniquePhone("man-" + Date.now());
      const submitRes = await fillAndSubmitApply(page, "여정수동", manualPhone);
      const doc = await findConsultationByPhone(adminDb, manualPhone, 15, stepStart);
      if (!doc) throw new Error(`수동 가입 문서 생성 실패 (status: ${submitRes?.status})`);
      manualConsultId = doc.id;
      await ensureAdminOrigin(page, base);
      await setEmulatorUserRole(adminDb, qaUid, "president");
      await trpcCall(page, "partnerAdmin.approvePartner", { consultationId: manualConsultId });
      return { ui: `수동 승인 완료 (${manualConsultId})`, doc: { collection: "consultationRequests", id: manualConsultId, field: "partnerApprovalStatus", expected: "approved" } };
    },
  },
  {
    id: "journey.05.member.link",
    mode: "ui",
    page: "/admin",
    run: async ({ page, base }) => {
      if (customerPage) {
        try { await customerPage.close(); } catch {}
        customerPage = null;
      }
      customerPage = await page.context().newPage();
      await customerPage.goto(`${base}/m/${autoCode}`, { waitUntil: "domcontentloaded", timeout: 20000 });

      // 5차: 띠 출현 대기 (최대 8초) — 시간 안에 안 나오면 띠 글자 원문을 담아 throw
      try {
        await customerPage.waitForFunction(
          () => /매니저/.test(document.querySelector('aside[aria-label="Referral Banner"]')?.innerText || ""),
          null,
          { timeout: 8000 }
        );
      } catch {
        const rawBandText = await customerPage.locator('aside[aria-label="Referral Banner"]').innerText().catch(() => "");
        throw new Error(`매니저 띠 확인 실패 (타임아웃, 원문: "${rawBandText}")`);
      }

      const bandText = await customerPage.locator('aside[aria-label="Referral Banner"]').innerText().catch(() => "");

      // localStorage cw_referral_code 확인
      const localCode = await customerPage.evaluate(() => localStorage.getItem("cw_referral_code"));
      if (!localCode || localCode.toUpperCase() !== autoCode.toUpperCase()) {
        throw new Error(`localStorage cw_referral_code 불일치 또는 누락: expected ${autoCode}, got ${localCode}`);
      }

      // context cookies 확인 (cw_ref_code)
      const cookies = await customerPage.context().cookies();
      const refCookie = cookies.find((c) => c.name === "cw_ref_code");
      if (!refCookie || refCookie.value.toUpperCase() !== autoCode.toUpperCase()) {
        throw new Error(`쿠키 cw_ref_code 불일치 또는 누락: expected ${autoCode}, got ${refCookie?.value}`);
      }

      return {
        ui: `매니저 띠 확인: ${bandText} (저장 확인)`,
        doc: { collection: "referralCodes", id: autoCode, field: "code", expected: autoCode },
      };
    },
  },
  {
    id: "journey.06.consult",
    mode: "ui",
    page: "/admin",
    run: async ({ adminDb, base }) => {
      if (!customerPage) {
        throw new Error("05 단계에서 생성된 고객 탭이 없습니다.");
      }
      try {
        const stepStart = new Date();
        await customerPage.goto(`${base}/m/${autoCode}`, { waitUntil: "domcontentloaded", timeout: 20000 });
        customerPhone = uniquePhone("cust-" + Date.now());
        const submitRes = await submitQuickConsult(customerPage, "여정고객", customerPhone);
        const cDoc = await findConsultationByPhone(adminDb, customerPhone, 15, stepStart);
        if (!cDoc) throw new Error(`상담 문서 생성 실패 (status: ${submitRes?.status})`);
        customerConsultId = cDoc.id;
        return { ui: `상담 접수 (${customerConsultId}) status:${submitRes?.status}`, doc: { collection: "consultationRequests", id: customerConsultId, field: "referralCode", expected: autoCode } };
      } finally {
        try { await customerPage.close(); } catch {}
        customerPage = null;
      }
    },
  },
  {
    id: "journey.07.performance",
    mode: "ui",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-referrals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(1000);
      const usages = await adminDb.collection("referralUsages").where("referralCode", "==", autoCode).get();
      if (usages.empty) throw new Error("실적(referralUsages) 0건");
      return { ui: `실적 확인 1건 (${autoCode})`, doc: { collection: "referralCodes", id: autoCode, field: "enabled", expected: true } };
    },
  },
  {
    id: "journey.08.reward",
    mode: "api",
    page: "/admin",
    run: async ({ page, adminDb, base }) => {
      await ensureAdminOrigin(page, base);
      await trpcCall(page, "partnerSettlement.updateCommissionTable", DEFAULT_COMMISSION_TABLE);
      await trpcCall(page, "adminOps.updateConsultationRequest", { id: customerConsultId, leadStage: "won" });
      const contractNo = uniqueContractNo();
      const today = kstToday();
      const ym = kstYearMonth();
      await trpcCall(page, "reward.request", { consultationId: customerConsultId, contractNo, contractDate: today, requestedTrack: "referral" });
      await setEmulatorUserRole(adminDb, qaUid, "president");
      await trpcCall(page, "reward.approve", { consultationId: customerConsultId, track: "referral" });
      return { ui: "보상 승인 완료", doc: { collection: "consultationRequests", id: customerConsultId, field: "rewardPayableMonth", expected: ym } };
    },
  },
  {
    id: "journey.09.settlement",
    mode: "api",
    page: "/admin",
    run: async ({ page, adminDb, base }) => {
      await ensureAdminOrigin(page, base);
      const ym = kstYearMonth();
      await trpcCall(page, "partnerSettlement.close", { yearMonth: ym });
      // partnerSettlement.confirm takes partnerId which resolvePartnerOwnerByCode / partnerSettlements use (autoCode or autoConsultId)
      try {
        await trpcCall(page, "partnerSettlement.confirm", { yearMonth: ym, partnerId: autoCode });
      } catch {
        await trpcCall(page, "partnerSettlement.confirm", { yearMonth: ym, partnerId: autoConsultId });
      }
      await trpcCall(page, "partnerSettlement.confirm", { yearMonth: ym });
      await trpcCall(page, "partnerSettlement.markPaid", { yearMonth: ym });
      const sSnap = await adminDb.collection("settlements").doc(ym).get();
      return { ui: `정산 완료 (${sSnap.data()?.status})`, doc: { collection: "settlements", id: ym, field: "status", expected: "paid" } };
    },
  },
  {
    id: "journey.10.disable",
    mode: "ui",
    page: "/admin",
    run: async ({ page, adminDb, base }) => {
      await ensureAdminOrigin(page, base);
      await setEmulatorUserRole(adminDb, qaUid, "super_admin");
      await trpcCall(page, "partnerAdmin.setReferralCodeEnabled", { id: autoCode, enabled: false });

      // 쿠키 없는 새로운 컨텍스트와 탭 생성
      const freshContext = await page.context().browser().newContext();
      try {
        const freshPage = await freshContext.newPage();
        await freshPage.goto(`${base}/m/${autoCode}`, { waitUntil: "domcontentloaded", timeout: 20000 });

        // 5차: 꺼진 코드 확인 - 3초 대기 후 글자에 "매니저" 없음 & localStorage 비어 있음
        await freshPage.waitForTimeout(3000);
        const disBandText = await freshPage.locator('aside[aria-label="Referral Banner"]').innerText().catch(() => "");
        if (/매니저/.test(disBandText)) {
          throw new Error(`비활성화된 코드인데 매니저 띠가 표시됨: "${disBandText}"`);
        }
        const disLocalCode = await freshPage.evaluate(() => localStorage.getItem("cw_referral_code"));
        if (disLocalCode) {
          throw new Error(`비활성화된 코드인데 localStorage cw_referral_code 저장됨: ${disLocalCode}`);
        }

        const stepStart = new Date();
        const disPhone = uniquePhone("dis-" + Date.now());
        const submitRes = await submitQuickConsult(freshPage, "여정비활성", disPhone);
        const disDoc = await findConsultationByPhone(adminDb, disPhone, 15, stepStart);
        if (disDoc?.referralCode) throw new Error(`꺼진 코드인데 referralCode 적용됨: ${disDoc.referralCode}`);
        return { ui: `비활성 코드 실적 차단 확인 (띠 미표시 확인) status:${submitRes?.status}`, doc: { collection: "referralCodes", id: autoCode, field: "enabled", expected: false } };
      } finally {
        await freshContext.close();
      }
    },
  },
  {
    id: "journey.11.cleanup",
    mode: "api",
    page: "/admin",
    run: async ({ page, adminDb, base }) => {
      let switchOk = false;
      let roleOk = false;
      let serverOk = false;
      const errors = {};

      try {
        // featureFlags.toggle requires super_admin role
        await ensureAdminOrigin(page, base);
        await setEmulatorUserRole(adminDb, qaUid, "super_admin");
        await trpcCall(page, "featureFlags.toggle", { key: "partner_code_auto_issue", isEnabled: false });
        switchOk = true;
      } catch (err) {
        console.error("Cleanup switch error:", err?.message);
        errors.switch = err?.message || String(err);
      }

      try {
        await setEmulatorUserRole(adminDb, qaUid, "president");
        roleOk = true;
      } catch (err) {
        console.error("Cleanup role error:", err?.message);
        errors.role = err?.message || String(err);
      }

      try {
        if (partnersProcess?.stop) {
          await partnersProcess.stop();
        }
        serverOk = true;
      } catch (err) {
        console.error("Cleanup server stop error:", err?.message);
        errors.server = err?.message || String(err);
      }

      if (!switchOk || !roleOk || !serverOk) {
        throw new Error(`클린업 일부 실패 (switch: ${switchOk}, role: ${roleOk}, server: ${serverOk}, errors: ${JSON.stringify(errors)})`);
      }

      return {
        ui: "클린업 완료",
        doc: {
          collection: "system_feature_flags",
          id: "partner_code_auto_issue",
          field: "isEnabled",
          expected: false,
          errors: Object.keys(errors).length > 0 ? errors : undefined,
        },
      };
    },
  },
];

// Cascading skip & JOURNEY_ONLY filter
const journeyOnly = process.env.JOURNEY_ONLY ? process.env.JOURNEY_ONLY.split(",").map((s) => s.trim()) : null;

export default ALL_STEPS.filter((step) => {
  if (!journeyOnly) return true;
  return journeyOnly.some((pat) => step.id.includes(pat));
}).map((step) => {
  const originalRun = step.run;
  return {
    ...step,
    run: async (args) => {
      if (failedPrior && step.id !== "journey.11.cleanup") {
        throw new Error("선행 단계 실패로 건너뜀");
      }
      try {
        return await originalRun(args);
      } catch (err) {
        if (step.id !== "journey.11.cleanup") {
          failedPrior = true;
        }
        throw err;
      }
    },
  };
});
