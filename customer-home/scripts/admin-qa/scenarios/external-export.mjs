import { trpcCall } from "../trpc-client.mjs";

const DEFAULT_COMMISSION_TABLE = [
  { track: "contract", minCount: 0, perUnitKrw: 200000, label: "10건 이하" },
  { track: "contract", minCount: 11, perUnitKrw: 220000, label: "11~15건" },
  { track: "contract", minCount: 16, perUnitKrw: 250000, label: "16건 이상" },
  { track: "referral", minCount: 0, perUnitKrw: 50000, label: "기본 소개" },
];

export default [
  {
    id: "auditLogs.exportCsv",
    mode: "api",
    page: "/admin/audit-logs",
    run: async () => ({
      skipped: true,
      reason: "super_admin 권한 필요 (allowedSkips)",
      ui: { pass: true, skipped: true, reason: "super_admin 권한 필요 (allowedSkips)", unverified: "external" },
    }),
  },
  {
    id: "consultationsExport.exportCsv",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "consultationsExport.exportCsv", {
        reason: "QA 고객 상담 내역 CSV 내보내기",
        includeContact: false,
      });
      const data = res.result?.data ?? res.data;
      const csv = data?.csv || "";
      if ((!csv.includes("접수일") && !csv.includes("고객명")) || !csv.startsWith("\uFEFF")) {
        throw new Error("상담 내역 CSV 헤더 형식 오류");
      }
      const auditSnap = await adminDb.collection("auditLogs").where("action", "==", "consultations.export_csv").limit(1).get();
      return {
        ui: { message: "상담 내보내기 CSV 헤더 및 감사로그 확인", unverified: "external" },
        doc: { collection: "auditLogs", id: auditSnap.empty ? "none" : auditSnap.docs[0].id, field: "action", expected: "consultations.export_csv" },
      };
    },
  },
  {
    id: "hqReportExport.create",
    mode: "api",
    page: "/admin/reports",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/reports`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "hqReportExport.create", {
        from: "2026-09-01", to: "2026-09-30", reason: "QA 본사 이관 내역 보고서 추출",
      });
      const data = res.result?.data ?? res.data;
      if (!data?.success || !data?.url) throw new Error("본사 보고서 생성 실패");
      const auditSnap = await adminDb.collection("auditLogs").where("action", "==", "hq_report.export").limit(1).get();
      return {
        ui: { message: "본사 보고서 생성 및 감사로그 확인", unverified: "external" },
        doc: { collection: "auditLogs", id: auditSnap.empty ? "none" : auditSnap.docs[0].id, field: "action", expected: "hq_report.export" },
      };
    },
  },
  {
    id: "marketingConsents.exportCsv",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "marketingConsents.exportCsv", { reason: "QA 마케팅 동의자 명단 추출" });
      const data = res.result?.data ?? res.data;
      const csv = data?.csv || "";
      if ((!csv.includes("이름") && !csv.includes("마케팅동의일")) || !csv.startsWith("\uFEFF")) {
        throw new Error("마케팅 동의 CSV 헤더 형식 오류");
      }
      const auditSnap = await adminDb.collection("auditLogs").where("action", "==", "marketing.export").limit(1).get();
      return {
        ui: { message: "마케팅 동의 CSV 헤더 및 감사로그 확인", unverified: "external" },
        doc: { collection: "auditLogs", id: auditSnap.empty ? "none" : auditSnap.docs[0].id, field: "action", expected: "marketing.export" },
      };
    },
  },
  {
    id: "partnerAdmin.exportSettlementCsv",
    mode: "api",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb, base }) => {
      await adminDb.collection("siteSettings").doc("commission_tiers").set({
        settingKey: "commission_tiers", settingValue: JSON.stringify(DEFAULT_COMMISSION_TABLE), updatedAt: new Date(),
      }, { merge: true });
      await adminDb.collection("settlements").doc("2026-09").set({
        yearMonth: "2026-09", status: "confirmed", updatedAt: new Date(),
      }, { merge: true });
      await adminDb.collection("referralCodes").doc("REF_QA2026").set({
        code: "REF_QA2026", partnerId: "partner_qa_exp", ownerId: "partner_qa_exp", partnerName: "QA파트너", status: "active", createdAt: new Date(),
      }, { merge: true });
      await adminDb.collection("partnerSettlements").doc("partner_qa_exp_2026-09").set({
        yearMonth: "2026-09", partnerId: "partner_qa_exp", code: "REF_QA2026",
        snapshot: { grossAmount: 200000, incomeTax: 6000, localIncomeTax: 600, netPayout: 193400, usageCount: 1, status: "confirmed", bankName: "국민은행", accountNumber: "123-456-789" },
        createdAt: new Date(),
      }, { merge: true });

      await page.goto(`${base}/admin/partner-referrals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "partnerAdmin.exportSettlementCsv", { year: 2026, month: 9 });
      const data = res.result?.data ?? res.data;
      const csv = data?.csvContent || data?.csv || "";
      if ((!csv.includes("지급연월") && !csv.includes("추천인코드")) || !csv.startsWith("\uFEFF")) {
        throw new Error("파트너 정산 CSV 헤더 형식 오류");
      }
      const auditSnap = await adminDb.collection("auditLogs").where("action", "==", "partner.tax_csv_export").limit(1).get();
      return {
        ui: { message: "파트너 정산 CSV 헤더 및 감사로그 확인", unverified: "external" },
        doc: { collection: "auditLogs", id: auditSnap.empty ? "none" : auditSnap.docs[0].id, field: "action", expected: "partner.tax_csv_export" },
      };
    },
  },
  {
    id: "systemConfigs.exportStaticSnapshot",
    mode: "api",
    page: "/admin/system",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/system`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "systemConfigs.exportStaticSnapshot");
      const data = res.result?.data ?? res.data;
      const payload = data?.json ?? data;
      if (!payload?.updatedAt || !Array.isArray(payload?.priceRanges) || payload.priceRanges.length === 0) {
        throw new Error(`정적 스냅샷 내보내기 실패: ${JSON.stringify(payload)}`);
      }
      return {
        ui: { message: "정적 스냅샷 내보내기 성공", unverified: "external" },
      };
    },
  },
];
