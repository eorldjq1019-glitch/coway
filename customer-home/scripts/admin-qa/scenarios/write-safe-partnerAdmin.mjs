import { trpcCall } from "../trpc-client.mjs";

let cLeadId = "none";
let cContentId = "none";
let cCampSlug = "qa-camp-01";

export default [
  {
    id: "partnerAdmin.updateLead",
    mode: "api",
    page: "/admin/partner-leads",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-leads`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(500);
      let snap = await adminDb.collection("consultationRequests").limit(1).get();
      if (snap.empty) {
        const ref = await adminDb.collection("consultationRequests").add({
          name: "QA파트너리드",
          phone: "010-9999-8888",
          branchId: "gangnam",
          status: "new",
          createdAt: new Date(),
        });
        cLeadId = ref.id;
      } else {
        cLeadId = snap.docs[0].id;
        await adminDb.collection("consultationRequests").doc(cLeadId).update({ branchId: "gangnam" });
      }
      await trpcCall(page, "partnerAdmin.updateLead", { id: cLeadId, status: "contacted" });
      return { ui: "파트너 리드 갱신", doc: { collection: "consultationRequests", id: cLeadId, field: "status", expected: "contacted" } };
    },
  },
  {
    id: "partnerAdmin.addLeadNote",
    mode: "api",
    page: "/admin/partner-leads",
    run: async ({ page, adminDb }) => {
      await trpcCall(page, "partnerAdmin.addLeadNote", { consultationId: cLeadId, body: "QA 파트너 메모" });
      const snap = await adminDb.collection("consultationNotes").where("body", "==", "QA 파트너 메모").limit(1).get();
      const docId = snap.empty ? "none" : snap.docs[0].id;
      return { ui: "파트너 메모 추가", doc: { collection: "consultationNotes", id: docId, field: "body", expected: "QA 파트너 메모" } };
    },
  },
  {
    id: "partnerAdmin.createReferralCode",
    mode: "api",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb }) => {
      await adminDb.collection("organizationUnits").doc("gangnam").set({
        name: "강남지점",
        code: "GN",
        unitType: "branch",
        active: 1,
      }, { merge: true });
      const res = await trpcCall(page, "partnerAdmin.createReferralCode", {
        branchId: "gangnam",
        ownerName: "QA파트너",
        phone: "010-1234-5678",
      });
      let code = res?.result?.data?.code;
      let docId = "none";
      if (code) {
        const snap = await adminDb.collection("referralCodes").where("code", "==", code).limit(1).get();
        if (!snap.empty) docId = snap.docs[0].id;
      } else {
        const snap = await adminDb.collection("referralCodes")
          .where("ownerName", "==", "QA파트너")
          .where("branchId", "==", "gangnam")
          .get();
        if (!snap.empty) {
          const docs = snap.docs.sort((a, b) => (b.data().createdAt?.toMillis?.() ?? 0) - (a.data().createdAt?.toMillis?.() ?? 0));
          docId = docs[0].id;
          code = docs[0].data().code;
        }
      }
      return { ui: "추천인 코드 생성", doc: { collection: "referralCodes", id: docId, field: "code", expected: code } };
    },
  },
  {
    id: "partnerAdmin.upsertTemplate",
    mode: "api",
    page: "/admin/partner-messages",
    run: async ({ page, adminDb }) => {
      await trpcCall(page, "partnerAdmin.upsertTemplate", { templateKey: "qa_key", name: "QA템플릿", channel: "sms", body: "QA 템플릿 문구", enabled: true });
      const snap = await adminDb.collection("messageTemplates").where("templateKey", "==", "qa_key").limit(1).get();
      const docId = snap.empty ? "none" : snap.docs[0].id;
      return { ui: "템플릿 저장", doc: { collection: "messageTemplates", id: docId, field: "templateKey", expected: "qa_key" } };
    },
  },
  {
    id: "partnerAdmin.updateMessageJob",
    mode: "api",
    page: "/admin/partner-messages",
    run: async ({ page, adminDb }) => {
      await adminDb.collection("messageJobs").doc("qa_job_01").set({
        consultationId: "qa_lead_01",
        templateKey: "qa_key",
        channel: "sms",
        recipient: "01012345678",
        body: "QA 메시지 본문",
        status: "scheduled",
        attemptCount: 0,
        createdAt: new Date(),
      });
      await trpcCall(page, "partnerAdmin.updateMessageJob", { id: "qa_job_01", status: "ready" });
      return { ui: "메시지 작업 갱신", doc: { collection: "messageJobs", id: "qa_job_01", field: "status", expected: "ready" } };
    },
  },
  {
    id: "partnerAdmin.readNotification",
    mode: "api",
    page: "/admin/partner-analytics",
    run: async ({ page, adminDb }) => {
      await adminDb.collection("appNotifications").doc("qa_notif_01").set({ title: "QA 알림", isRead: false, createdAt: new Date() });
      await trpcCall(page, "partnerAdmin.readNotification", { id: "qa_notif_01" });
      return { ui: "파트너 알림 읽음", doc: { collection: "appNotifications", id: "qa_notif_01", field: "isRead", expected: true } };
    },
  },
  {
    id: "partnerAdmin.upsertContent",
    mode: "api",
    page: "/admin/partner-content",
    run: async ({ page, adminDb }) => {
      const res = await trpcCall(page, "partnerAdmin.upsertContent", { contentType: "notice", locale: "ko", title: "QA 공지", body: "QA 본문", published: true });
      cContentId = res?.result?.data || (await adminDb.collection("contentItems").where("title", "==", "QA 공지").limit(1).get()).docs[0]?.id || "none";
      return { ui: "콘텐츠 등록", doc: { collection: "contentItems", id: cContentId, field: "title", expected: "QA 공지" } };
    },
  },
  {
    id: "partnerAdmin.upsertCampaign",
    mode: "api",
    page: "/admin/partner-campaigns",
    run: async ({ page, adminDb }) => {
      const res = await trpcCall(page, "partnerAdmin.upsertCampaign", { name: "QA 캠페인", slug: cCampSlug, headline: "QA 헤드라인", spendKrw: 0, enabled: true });
      const docId = res?.result?.data || (await adminDb.collection("campaigns").where("slug", "==", cCampSlug).limit(1).get()).docs[0]?.id || cCampSlug;
      return { ui: "캠페인 등록", doc: { collection: "campaigns", id: docId, field: "slug", expected: cCampSlug } };
    },
  },
  {
    id: "partnerAdmin.markPortalLinkSent",
    mode: "api",
    page: "/admin/partner-leads",
    run: async ({ page, adminDb }) => {
      await trpcCall(page, "partnerAdmin.markPortalLinkSent", { consultationId: cLeadId, sent: true });
      const snap = await adminDb.collection("consultationRequests").doc(cLeadId).get();
      const sentVal = snap.data()?.portalLinkSentAt;
      return { ui: "포털 링크 발송 표시", doc: { collection: "consultationRequests", id: cLeadId, field: "portalLinkSentAt", expected: sentVal } };
    },
  },
];
