import { SEL } from "../selectors.mjs";

export default [
  {
    id: "adminOps.unmaskConsultationPhone",
    mode: "ui",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      const docId = "qa-unmask-lead-target";
      await adminDb.collection("consultationRequests").doc(docId).set({
        id: docId, customerName: "QA_마스킹해제대상", phone: "010-9999-1111", status: "new", createdAt: new Date(), updatedAt: new Date(Date.now() - 60000),
      });

      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(500);

      const tableTabBtn = page.locator("button:has-text('고객 목록')").first();
      await tableTabBtn.waitFor({ state: "visible", timeout: 10000 });
      await tableTabBtn.click();
      await page.waitForTimeout(500);

      const row = page.locator("table tbody tr").filter({ hasText: "QA_마스킹해제대상" }).first();
      await row.waitFor({ state: "visible", timeout: 10000 });
      await row.click();

      const drawer = page.locator("aside.admin-drawer-panel, .admin-drawer-overlay").first();
      await drawer.waitFor({ state: "visible", timeout: 10000 });

      // 거부 경로 검증: 언마스킹 전에는 감사로그 부존재 (부수효과 0회)
      const preAudit = await adminDb
        .collection("auditLogs")
        .where("entityId", "==", docId)
        .where("action", "==", "consultation.unmask_phone")
        .limit(1)
        .get();
      if (!preAudit.empty) throw new Error("사전 감사로그 존재 (부수효과 검증 실패)");

      const eyeBtn = drawer.locator("[data-pii='true'] button, button:has(svg.lucide-eye)").first();
      await eyeBtn.waitFor({ state: "visible", timeout: 8000 });

      await eyeBtn.click();
      const ok = page.locator(SEL.common.unmaskReasonCall).first();
      await ok.waitFor({ state: "visible", timeout: 5000 });
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/trpc/adminOps.unmaskConsultationPhone") && r.status() === 200, { timeout: 15000 }),
        ok.click(),
      ]);

      await page.waitForTimeout(500);
      const postAudit = await adminDb
        .collection("auditLogs")
        .where("entityId", "==", docId)
        .where("action", "==", "consultation.unmask_phone")
        .limit(1)
        .get();
      const auditDocId = postAudit.empty ? "none" : postAudit.docs[0].id;

      return {
        ui: `전화번호 언마스킹 열람 완료 (status: ${res.status()}) [거부경로: 사전 감사로그 부존재 부수효과 0회 확인]`,
        doc: { collection: "auditLogs", id: auditDocId, field: "action", expected: "consultation.unmask_phone" },
      };
    },
  },
  {
    id: "consultationLocks.forceUnlockConsultation",
    mode: "ui",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      const docId = "qa-force-unlock-lead";
      await adminDb.collection("consultationRequests").doc(docId).set({
        id: docId, customerName: "QA_강제락해제대상", name: "QA_강제락해제대상", phone: "010-8888-2222", status: "new",
        lockedBy: { openId: "other_agent_id", name: "타상담원", lockedAt: new Date() },
        createdAt: new Date(), updatedAt: new Date(),
      });

      await page.route("**/api/trpc/consultationLocks.lockConsultation*", (route) =>
        route.fulfill({
          status: 200, contentType: "application/json",
          body: JSON.stringify({ result: { data: { json: { isLocked: true, lockedBy: { openId: "other_agent_id", name: "타상담원" } } } } }),
        })
      );

      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(500);

      const tableTabBtn = page.locator("button:has-text('고객 목록')").first();
      await tableTabBtn.waitFor({ state: "visible", timeout: 10000 });
      await tableTabBtn.click();
      await page.waitForTimeout(500);

      const row = page.locator("table tbody tr").filter({ hasText: "QA_강제락해제대상" }).first();
      await row.waitFor({ state: "visible", timeout: 10000 });
      await row.click();

      const drawer = page.locator("aside.admin-drawer-panel, .admin-drawer-overlay").first();
      await drawer.waitFor({ state: "visible", timeout: 10000 });

      const unlockBtn = drawer.locator("button:has-text('팀장 해제')").first();
      await unlockBtn.waitFor({ state: "visible", timeout: 8000 });

      page.once("dialog", (d) => d.accept().catch(() => {}));

      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/trpc/consultationLocks.forceUnlockConsultation") && r.status() === 200, { timeout: 15000 }),
        unlockBtn.click(),
      ]);

      await page.unroute("**/api/trpc/consultationLocks.lockConsultation*");
      await page.waitForTimeout(500);
      return {
        ui: `상담 락 강제 해제 완료 (status: ${res.status()})`,
        doc: { collection: "consultationRequests", id: docId, field: "lockedBy", expected: null },
      };
    },
  },
  {
    id: "leadInbox.processDeletion",
    mode: "ui",
    page: "/admin/inbox",
    run: async ({ page, adminDb, base }) => {
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      const docId = "qa-lead-deletion-inbox-target";
      await adminDb.collection("consultationRequests").doc(docId).set({
        id: docId, customerName: "QA_삭제인박스대상", name: "QA_삭제인박스대상", phone: "010-7777-3333",
        status: "cancel_requested", deletionRequestedAt: new Date().toISOString(), deletionReason: "고객 파기 요청",
        branchId: "gangnam", assigneeId: actorId, assignedToUserId: actorId, createdAt: new Date(), updatedAt: new Date(),
      });

      await page.goto(`${base}/admin/inbox`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(1000);

      const allTab = page.locator("button:has-text('전체')").first();
      if (await allTab.isVisible()) await allTab.click();
      await page.waitForTimeout(500);

      const card = page.locator("div").filter({ hasText: "QA_삭제인박스대상" }).filter({ has: page.locator("button:has-text('파기/마스킹')") }).last();
      await card.waitFor({ state: "visible", timeout: 10000 });

      const destroyBtn = card.locator("button:has-text('파기/마스킹')").first();
      await destroyBtn.waitFor({ state: "visible", timeout: 8000 });

      await destroyBtn.click();
      const ok = page.locator(SEL.common.confirmOk).first();
      await ok.waitFor({ state: "visible", timeout: 5000 });
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/trpc/leadInbox.processDeletion") && r.status() === 200, { timeout: 15000 }),
        ok.click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: `인박스 삭제/마스킹 집행 완료 (status: ${res.status()})`,
        doc: { collection: "consultationRequests", id: docId, field: "isPurged", expected: true },
      };
    },
  },
  {
    id: "marketingConsents.optOut",
    mode: "ui",
    page: "/admin/marketing-consents",
    run: async ({ page, adminDb, base }) => {
      const docId = "qa-consent-optout-target";
      await adminDb.collection("consultationRequests").doc(docId).set({
        id: docId,
        customerName: "QA_동의철회고객",
        name: "QA_동의철회고객",
        phone: "010-6666-4444",
        status: "new",
        marketingConsentAt: new Date().toISOString(),
        createdAt: new Date(),
        updatedAt: new Date(Date.now() - 60000),
      });

      await page.goto(`${base}/admin/marketing-consents`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(500);

      const row = page.locator("table.amc-table tbody tr").filter({ hasText: "010-****-4444" }).first();
      await row.waitFor({ state: "visible", timeout: 10000 });

      const optOutBtn = row.locator("button:has-text('철회')").first();
      await optOutBtn.click();

      const modal = page.locator(".amc-modal").first();
      await modal.waitFor({ state: "visible", timeout: 8000 });

      // 거부 경로: 사유 미입력 시 수신거부 확정 버튼 disabled 확인 (부수효과 0회)
      const confirmBtn = modal.locator("button:has-text('수신거부 확정')").first();
      const emptyDisabled = await confirmBtn.isDisabled();
      if (!emptyDisabled) throw new Error("사유 미입력 시 철회 버튼 활성화 (거부 경로 실패)");

      const reasonInput = modal.locator("input[placeholder*='철회 사유']").first();
      await reasonInput.fill("고객 본인 유선 철회 요청");

      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/marketingConsents.optOut") && r.status() === 200,
          { timeout: 15000 }
        ),
        confirmBtn.click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: `마케팅 수신동의 철회 완료 (status: ${res.status()}) [거부경로: 사유 미입력시 버튼 비활성 부수효과 0회 확인]`,
        doc: { collection: "consultationRequests", id: docId, field: "marketingOptOutReason", expected: "고객 본인 유선 철회 요청" },
      };
    },
  },
];
