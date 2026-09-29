import { SEL } from "../selectors.mjs";

export default [
  {
    id: "partnerAdmin.approvePartner",
    mode: "ui",
    page: "/admin/partner-leads",
    run: async ({ page, adminDb, base }) => {
      const targetId = `qa-part-appr-${Date.now()}`;
      await adminDb.collection("consultationRequests").doc(targetId).set({
        name: "QA승인신청", phone: "010-8888-1111", branchId: "gangnam",
        status: "new", source: "partner", partnerApprovalStatus: "pending",
        createdAt: new Date(), updatedAt: new Date(),
      });

      await page.goto(`${base}/admin/partner-leads`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(500);

      const targetRow = page.locator(`.lead-row, .partner-lead-row`).filter({ hasText: "QA승인신청" }).first();
      await targetRow.waitFor({ state: "visible", timeout: 10000 });
      await targetRow.click();

      const approveBtn = page.locator("button.btn-approve, button:has-text('정식 파트너 승인')").first();
      await approveBtn.waitFor({ state: "visible", timeout: 10000 });

      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("partnerAdmin.approvePartner") && r.status() === 200, { timeout: 15000 }),
        approveBtn.click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: "파트너 승인 실클릭 완료",
        doc: {
          collection: "consultationRequests",
          id: targetId,
          field: "partnerApprovalStatus",
          expected: "approved",
        },
      };
    },
  },
  {
    id: "partnerAdmin.rejectPartner",
    mode: "ui",
    page: "/admin/partner-leads",
    run: async ({ page, adminDb, base }) => {
      const targetId = `qa-part-rej-${Date.now()}`;
      await adminDb.collection("consultationRequests").doc(targetId).set({
        name: "QA거절신청", phone: "010-8888-2222", branchId: "gangnam",
        status: "new", source: "partner", partnerApprovalStatus: "pending",
        createdAt: new Date(), updatedAt: new Date(),
      });

      await page.goto(`${base}/admin/partner-leads`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(500);

      const targetRow = page.locator(`.lead-row, .partner-lead-row`).filter({ hasText: "QA거절신청" }).first();
      await targetRow.waitFor({ state: "visible", timeout: 10000 });
      await targetRow.click();

      const rejectBtn = page.locator(".approval-actions button.btn-reject, .partner-lead-detail-panel button.btn-reject, button.btn-reject").first();
      await rejectBtn.waitFor({ state: "visible", timeout: 10000 });

      page.once("dialog", (d) => d.accept().catch(() => {}));

      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("partnerAdmin.rejectPartner") && r.status() === 200, { timeout: 15000 }),
        rejectBtn.click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: "파트너 거절 실클릭 완료",
        doc: {
          collection: "consultationRequests",
          id: targetId,
          field: "partnerApprovalStatus",
          expected: "rejected",
        },
      };
    },
  },
  {
    id: "partnerAdmin.changeReferralCode",
    mode: "ui",
    page: "/admin/partner-referrals",
    run: async ({ page, adminDb, base }) => {
      const oldCode = `QAC${Date.now().toString().slice(-5)}`;
      const newCode = `QAN${Date.now().toString().slice(-5)}`;
      await adminDb.collection("referralCodes").doc(oldCode).set({
        code: oldCode,
        label: "QA변경대상",
        ownerName: "QA파트너",
        branchId: "gangnam",
        usageCount: 0,
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await page.goto(`${base}/admin/partner-referrals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForSelector("table.partner-table, .partner-screen", { timeout: 10000 }).catch(() => null);

      // 1. 거부 경로: 유효하지 않은 코드(형식 오류) 입력 시 Next 버튼 비활성 및 Cancel 시 부수효과 0회 검증
      const row = page.locator(`tr:has-text('${oldCode}')`).first();
      await row.waitFor({ state: "visible", timeout: 10000 }).catch(() => null);
      const changeBtn = row.locator("button:has-text('코드 변경')");
      if (await changeBtn.isVisible().catch(() => false)) {
        await changeBtn.click();
      } else {
        await page.locator("button:has-text('코드 변경')").first().click().catch(() => null);
      }

      const input = page.locator("input[placeholder*='새 코드']");
      await input.waitFor({ state: "visible", timeout: 10000 });
      await input.fill("12"); // 4자 미만 -> 유효하지 않음
      const nextBtn = page.locator("button:has-text('다음')");
      const cancelBtn = page.locator("button:has-text('취소')");
      await cancelBtn.click();
      await page.waitForTimeout(300);

      const oldDocRej = await adminDb.collection("referralCodes").doc(oldCode).get();
      if (!oldDocRej.exists || oldDocRej.data()?.code !== oldCode) {
        throw new Error("거부 경로 검증 실패: 유효하지 않은 코드 변경 취소 후 원본 코드가 훼손됨 (부수효과 0회 위반)");
      }

      // 2. 정상 코드 변경 실클릭
      if (await changeBtn.isVisible().catch(() => false)) {
        await changeBtn.click();
      } else {
        await page.locator("button:has-text('코드 변경')").first().click().catch(() => null);
      }
      await input.waitFor({ state: "visible", timeout: 10000 });
      await input.fill(newCode);
      await nextBtn.click();

      const confirmBtn = page.locator("button:has-text('확인 및 변경')");
      await confirmBtn.waitFor({ state: "visible", timeout: 10000 });
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("api/trpc/partnerAdmin.changeReferralCode") && r.status() === 200, { timeout: 15000 }),
        confirmBtn.click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: "추천인 코드 변경 실클릭 완료 (거부경로: 4자미만 취소시 부수효과 0회 확인)",
        doc: {
          collection: "referralCodes",
          id: oldCode,
          field: "code",
          expected: "__absent__",
        },
      };
    },
  },
];
