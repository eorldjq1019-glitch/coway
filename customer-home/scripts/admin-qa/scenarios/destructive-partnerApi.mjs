import crypto from "node:crypto";
import { trpcCall, trpcCallNode } from "../trpc-client.mjs";

const cYearMonth = `2026-0${Math.floor(Math.random() * 8) + 1}`;

const DEFAULT_COMMISSION_TABLE = [
  { track: "contract", minCount: 0, perUnitKrw: 200000, label: "10건 이하" },
  { track: "contract", minCount: 11, perUnitKrw: 220000, label: "11~15건" },
  { track: "contract", minCount: 16, perUnitKrw: 250000, label: "16건 이상" },
  { track: "referral", minCount: 0, perUnitKrw: 50000, label: "기본 소개" },
];

export default [
  {
    id: "partnerAdmin.revokePortalToken",
    mode: "ui",
    page: "/admin/partner-leads",
    run: async ({ page, adminDb, base }) => {
      const pId = `qa-prevoke-${Date.now()}`;
      const code = `QAR${Date.now().toString().slice(-5)}`;
      const jti = `qa-jti-${Date.now()}`;

      await adminDb.collection("consultationRequests").doc(pId).set({
        name: "QA토큰폐기대상", phone: "010-8888-3333", branchId: "gangnam",
        status: "new", source: "partner", inquiryType: "partner",
        partnerApprovalStatus: "approved", referralCode: code,
        createdAt: new Date(), updatedAt: new Date(),
      });
      await adminDb.collection("referralCodes").doc(code).set({
        code, partnerId: pId, branchId: "gangnam", enabled: true, ownerName: "QA토큰폐기대상", createdAt: new Date(),
      });
      await adminDb.collection("partnerPortalTokens").doc(jti).set({
        partnerId: pId, branchId: "gangnam", code,
        exp: Math.floor(Date.now() / 1000) + 86400 * 30, createdAt: new Date(), revokedAt: null,
      });

      await page.goto(`${base}/admin/partner-leads`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(500);

      const targetRow = page.locator(".partner-lead-card, .partner-lead-row, .lead-row").filter({ hasText: "QA토큰폐기대상" }).first();
      await targetRow.waitFor({ state: "visible", timeout: 10000 });
      await targetRow.click();

      // 토큰 목록 로딩 대기
      await page.waitForResponse((r) => r.url().includes("partnerAdmin.activePortalTokens")).catch(() => {});
      const revokeBtn = page.locator("button:has-text('폐기')").first();
      await revokeBtn.waitFor({ state: "visible", timeout: 10000 });

      // 거부 경로: API로 잘못된 jti 호출 → 4xx(NOT_FOUND) 거부 및 기존 토큰 문서 불변 검증 (Node fetch로 콘솔 노이즈 방지)
      let rejected = false;
      try {
        await trpcCallNode(page, "partnerAdmin.revokePortalToken", { jti: "invalid-non-existent-jti-qa" }, base);
      } catch (err) {
        if (err.message.includes("404") || err.message.includes("NOT_FOUND") || err.message.includes("존재하지 않는")) {
          rejected = true;
        }
      }
      if (!rejected) throw new Error("거부 경로 실패: 잘못된 jti로 폐기 시도 시 4xx 에러로 거부되지 않음");
      const preSnap = await adminDb.collection("partnerPortalTokens").doc(jti).get();
      if (preSnap.data()?.revokedAt) throw new Error("거부 경로 실패: 잘못된 jti 요청 후 기존 토큰이 변경됨 (부수효과 발생)");

      // 정상 경로: confirm 승인 후 토큰 폐기 실클릭
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("partnerAdmin.revokePortalToken") && r.status() === 200, { timeout: 15000 }),
        revokeBtn.click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: `파트너 포털 토큰 폐기 실클릭 완료 (status: ${res.status()}) [거부경로: 잘못된 jti 4xx 거부 및 기존토큰 불변 확인]`,
        doc: { collection: "partnerPortalTokens", id: jti, field: "revocationReason", expected: "admin_manual_revoke" },
      };
    },
  },
  {
    id: "partnerPortal.saveBankAccount",
    mode: "api",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-referrals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const pId = `qa-pbank-${Date.now()}`;
      const code = `QA${Date.now().toString().slice(-6)}`;
      await adminDb.collection("consultationRequests").doc(pId).set({
        name: "QA파트너계좌", phone: "010-8888-2222", branchId: "gangnam",
        partnerApprovalStatus: "approved", status: "completed", createdAt: new Date(),
      });
      await adminDb.collection("referralCodes").doc(code).set({
        code, partnerId: pId, branchId: "gangnam", enabled: true, ownerName: "QA파트너계좌", createdAt: new Date(),
      });
      const issueRes = await trpcCall(page, "partnerPortal.issueToken", { partnerId: pId, code });
      const token = (issueRes.result?.data ?? issueRes.data)?.token;

      await trpcCall(page, "partnerPortal.saveBankAccount", {
        token, bankName: "국민은행", accountHolder: "홍길동", accountNumber: "123-456-789012",
      });
      return {
        ui: "파트너 계좌번호 저장 완료",
        doc: { collection: "partnerBankAccounts", id: pId, field: "pending.maskedAccount", expected: "***-9012" },
      };
    },
  },
  {
    id: "partnerSettlement.close",
    mode: "api",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-referrals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await adminDb.collection("settlements").doc(cYearMonth).set({
        yearMonth: cYearMonth, status: "draft", createdAt: new Date(), updatedAt: new Date(),
      });
      await trpcCall(page, "partnerSettlement.close", { yearMonth: cYearMonth });
      return {
        ui: "월간 정산 마감 완료",
        doc: { collection: "settlements", id: cYearMonth, field: "status", expected: "closed" },
      };
    },
  },
  {
    id: "partnerSettlement.confirm",
    mode: "api",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-referrals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await adminDb.collection("settlements").doc(cYearMonth).set({
        yearMonth: cYearMonth, status: "closed", grossAmount: 1000000, withholdingTax: 33000, netAmount: 967000, updatedAt: new Date(),
      }, { merge: true });
      await trpcCall(page, "partnerSettlement.confirm", { yearMonth: cYearMonth });
      return {
        ui: "정산 내역 확정 완료",
        doc: { collection: "settlements", id: cYearMonth, field: "status", expected: "confirmed" },
      };
    },
  },
  {
    id: "partnerSettlement.markPaid",
    mode: "api",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-referrals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await trpcCall(page, "partnerSettlement.markPaid", { yearMonth: cYearMonth });
      return {
        ui: "정산 지급 완료 처리",
        doc: { collection: "settlements", id: cYearMonth, field: "paidStatus", expected: "paid" },
      };
    },
  },
  {
    id: "partnerSettlement.resolveDispute",
    mode: "api",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-referrals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const dispId = `qa-disp-${Date.now()}`;
      await adminDb.collection("attributionDisputes").doc(dispId).set({
        phone: "010-9999-7777", firstCode: "CODE_A", lastCode: "CODE_B", status: "open", createdAt: new Date(),
      });
      await trpcCall(page, "partnerSettlement.resolveDispute", { disputeId: dispId, resolvedCode: "CODE_A" });
      return {
        ui: "기여 분쟁 해결 완료",
        doc: { collection: "attributionDisputes", id: dispId, field: "status", expected: "resolved" },
      };
    },
  },
  {
    id: "partnerSettlement.updateCommissionTable",
    mode: "api",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-referrals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await trpcCall(page, "partnerSettlement.updateCommissionTable", DEFAULT_COMMISSION_TABLE);
      return {
        ui: "커미션 테이블 갱신 완료",
        doc: { collection: "siteSettings", id: "commission_tiers", field: "settingKey", expected: "commission_tiers" },
      };
    },
  },
  {
    id: "partnerSettlement.matchHq",
    mode: "api",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-referrals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const rowId = `row-${Date.now()}`;
      await trpcCall(page, "partnerSettlement.matchHq", {
        yearMonth: cYearMonth,
        rows: [{ id: rowId, sellerCode: "HQ001", orderDate: `${cYearMonth}-01`, settlementAmount: 200000 }],
      });
      return {
        ui: "본사 대사 매칭 완료",
        doc: { collection: `hqSettlementRows/${cYearMonth}/rows`, id: rowId, field: "sellerCode", expected: "HQ001" },
      };
    },
  },
];
