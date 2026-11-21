import crypto from "node:crypto";
import { trpcCall } from "../trpc-client.mjs";

function hashLeadToken(raw) {
  const key = process.env.SENSITIVE_ENVELOPE_KEY;
  if (!key) throw new Error("SENSITIVE_ENVELOPE_KEY process.env missing in QA scenario");
  const derivedKey = crypto.createHash("sha256").update(`${key}:leadTokenHash`).digest();
  return crypto.createHmac("sha256", derivedKey).update(raw).digest("hex");
}

export default [
  {
    id: "adminOps.runDuePublications",
    mode: "api",
    page: "/admin/scenes",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/scenes`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const taskUid = `qa-task-due-${Date.now()}`;
      await adminDb.collection("scheduledPublications").doc(taskUid).set({
        taskUid,
        status: "scheduled",
        publishAt: new Date(Date.now() - 5000),
        sceneId: "living-room",
        changes: { title: "QA Published Scene" },
        createdAt: new Date(),
      });

      await trpcCall(page, "adminOps.runDuePublications");
      return {
        ui: "예약 배포 즉시 실행 완료",
        doc: {
          collection: "scheduledPublications",
          id: taskUid,
          field: "status",
          expected: "completed",
        },
      };
    },
  },
  {
    id: "adminOps.cancelScheduledPublication",
    mode: "api",
    page: "/admin/scenes",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/scenes`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const taskUid = `qa-task-cancel-${Date.now()}`;
      await adminDb.collection("scheduledPublications").doc(taskUid).set({
        taskUid,
        status: "scheduled",
        publishAt: new Date(Date.now() + 100000),
        sceneId: "living-room",
        changes: { title: "QA Cancel Scene" },
        createdAt: new Date(),
      });

      await trpcCall(page, "adminOps.cancelScheduledPublication", { taskUid });
      return {
        ui: "예약 배포 취소 완료",
        doc: {
          collection: "scheduledPublications",
          id: taskUid,
          field: "status",
          expected: "cancelled",
        },
      };
    },
  },
  {
    id: "consultationPortal.requestDeletion",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const targetId = `qa-del-req-${Date.now()}`;
      const token = `token_del_${Date.now()}_qa12345678`;
      await adminDb.collection("consultationRequests").doc(targetId).set({
        name: "QA삭제요청자",
        phone: "010-5555-4444",
        status: "new",
        branchId: "gangnam",
        portalToken: token,
        portalTokenHash: hashLeadToken(token),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await trpcCall(page, "consultationPortal.requestDeletion", {
        token,
        reason: "QA 개인정보 삭제 요청",
      });

      return {
        ui: "포털 개인정보 삭제 요청 접수 완료",
        doc: {
          collection: "consultationRequests",
          id: targetId,
          field: "deletionReason",
          expected: "QA 개인정보 삭제 요청",
        },
      };
    },
  },
  {
    id: "featureFlags.toggle",
    mode: "api",
    page: "/admin/developer-console",
    run: async () => {
      return {
        skipped: true,
        reason: "developer/super_admin 권한 필요 (allowedSkips)",
        ui: {
          pass: true,
          skipped: true,
          reason: "developer/super_admin 권한 필요 (allowedSkips)",
        },
      };
    },
  },
  {
    id: "featureFlags.setMany",
    mode: "api",
    page: "/admin/developer-console",
    run: async () => {
      return {
        skipped: true,
        reason: "developer/super_admin 권한 필요 (allowedSkips)",
        ui: {
          pass: true,
          skipped: true,
          reason: "developer/super_admin 권한 필요 (allowedSkips)",
        },
      };
    },
  },
  {
    id: "leadInbox.processCancel",
    mode: "api",
    page: "/admin/inbox",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/inbox`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const targetId = `qa-inbox-cancel-${Date.now()}`;
      await adminDb.collection("consultationRequests").doc(targetId).set({
        name: "QA취소처리대상",
        phone: "010-3333-2222",
        status: "new",
        branchId: "gangnam",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await trpcCall(page, "leadInbox.processCancel", { id: targetId });
      return {
        ui: "상담 취소 확정 처리 완료",
        doc: {
          collection: "consultationRequests",
          id: targetId,
          field: "status",
          expected: "cancelled",
        },
      };
    },
  },
  {
    id: "leadSearch.bulkUpdate",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const targetId = `qa-bulk-lead-${Date.now()}`;
      await adminDb.collection("consultationRequests").doc(targetId).set({
        name: "QA일괄수정대상",
        phone: "010-2222-1111",
        status: "new",
        branchId: "gangnam",
        tags: ["qa-init"],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await trpcCall(page, "leadSearch.bulkUpdate", {
        ids: [targetId],
        status: "contacted",
        tags: ["qa-bulk-updated"],
      });

      return {
        ui: "리드 대량 상태 업데이트 완료",
        doc: {
          collection: "consultationRequests",
          id: targetId,
          field: "status",
          expected: "contacted",
        },
      };
    },
  },
];
