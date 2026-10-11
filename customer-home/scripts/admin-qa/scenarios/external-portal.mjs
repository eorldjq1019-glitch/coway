import { trpcCall } from "../trpc-client.mjs";

export default [
  {
    id: "admin.resendApproval",
    mode: "api",
    page: "/admin/login",
    run: async ({ page, adminDb, base }) => {
      const usersSnap = await adminDb.collection("users").get();
      for (const d of usersSnap.docs) {
        await d.ref.set({ lastApprovalRequestAt: null }, { merge: true });
      }
      for (const uid of ["fAC9aM6kIbaqdgUIDtFOPI8rdDh1", "president"]) {
        await adminDb.collection("users").doc(uid).set({
          openId: uid, email: "qa@coway.local", name: "QA대표", role: "president", lastApprovalRequestAt: null,
        }, { merge: true });
      }
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await trpcCall(page, "admin.resendApproval");
      return {
        ui: { message: "관리자 승인 재요청 알림 발송 완료", unverified: "external" },
      };
    },
  },
  {
    id: "appointments.issueCalendarToken",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      const agentOpenId = "qa-lane-agent";
      await adminDb.collection("users").doc(agentOpenId).set(
        {
          openId: agentOpenId,
          name: "QA상담원",
          email: "qa-lane-agent@coway-2026.local",
          role: "agent",
          branchId: null,
          workStatus: "active",
          createdAt: new Date(),
        },
        { merge: true }
      );
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const res = await trpcCall(page, "appointments.issueCalendarToken", {
        assigneeId: agentOpenId, expiresInHours: 72,
      });
      const data = res.result?.data ?? res.data;
      const url = data?.url || "";
      if (!url.startsWith("/api/calendar.ics?token=")) {
        throw new Error(`캘린더 토큰 피드 URL 형식 오류: ${url}`);
      }
      return {
        ui: { message: "캘린더 ICS 피드 토큰 발급 완료", unverified: "external" },
      };
    },
  },
  {
    id: "consultationPortal.reissueLink",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const phone = "010-7777-8888", leadId = `qa-reissue-${Date.now()}`;
      await adminDb.collection("consultationRequests").doc(leadId).set({
        name: "QA재발급고객", phone: "01077778888", status: "new", branchId: "gangnam", createdAt: new Date(),
      });
      await trpcCall(page, "consultationPortal.reissueLink", { phone });
      return {
        ui: { message: "고객 포털 링크 재발급 요청 처리 완료", unverified: "external" },
      };
    },
  },
  {
    id: "consultations.create",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const leadId = `qa-lead-resend-${Date.now()}`;
      await adminDb.collection("consultationRequests").doc(leadId).set({
        name: "QA문자재발송고객", phone: "010-9999-5555", status: "new", branchId: "gangnam", createdAt: new Date(),
      });
      await trpcCall(page, "consultations.create", { action: "resendSms", consultationId: leadId });
      return {
        ui: { message: "상담 안내 문자 재발송 처리 완료", unverified: "external" },
      };
    },
  },
  {
    id: "crmDispatcher.prepareSmsTemplate",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const leadId = `qa-sms-tmpl-${Date.now()}`;
      await adminDb.collection("consultationRequests").doc(leadId).set({
        name: "QA템플릿고객", phone: "010-3333-7777", status: "new", branchId: "gangnam", createdAt: new Date(),
      });
      await trpcCall(page, "crmDispatcher.prepareSmsTemplate", {
        consultationId: leadId, templateType: "quote_schedule", customerName: "홍길동", customerPhone: "010-3333-7777",
      });
      return {
        ui: { message: "상담원 SMS 템플릿 준비 완료", unverified: "external" },
      };
    },
  },
  {
    id: "intake.submitToHq",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const consultId = `qa-hq-submit-${Date.now()}`;
      await adminDb.collection("consultationRequests").doc(consultId).set({
        name: "QA본사제출고객", phone: "010-1234-9876", status: "new", branchId: "gangnam", createdAt: new Date(),
      });
      await adminDb.collection("intakePackets").doc(consultId).set({
        consultationId: consultId, contractorType: "individual", schemaVersion: 1, isReady: true,
        missingKeys: [], values: { contractorName: "QA본사제출고객", phone: "010-1234-9876" }, updatedAt: new Date(),
      });
      await trpcCall(page, "intake.submitToHq", { consultationId: consultId });
      return {
        ui: { message: "본사 수기접수 대기 상태 전이 완료", unverified: "external" },
        doc: { collection: "consultationRequests", id: consultId, field: "status", expected: "submitted-to-hq" },
      };
    },
  },
  {
    id: "partnerPortal.issueToken",
    mode: "api",
    page: "/admin/partner-leads",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-leads`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const partnerId = `qa-partner-token-${Date.now()}`;
      const code = `QAT${Date.now().toString().slice(-5)}`;
      await adminDb.collection("consultationRequests").doc(partnerId).set({
        name: "QA파트너토큰", phone: "010-7777-6666", branchId: "gangnam", partnerApprovalStatus: "approved", status: "completed", createdAt: new Date(),
      });
      await adminDb.collection("referralCodes").doc(code).set({
        code, partnerId, branchId: "gangnam", enabled: true, ownerName: "QA파트너", createdAt: new Date(),
      });
      await trpcCall(page, "partnerPortal.issueToken", { partnerId, code });
      return {
        ui: { message: "파트너 포털 인증 토큰 발급 완료", unverified: "external" },
      };
    },
  },
];
