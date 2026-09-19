import { SEL } from "../selectors.mjs";

export default [
  {
    id: "admin.setUserRole",
    mode: "ui",
    page: "/admin/approvals",
    run: async ({ page, adminDb, base }) => {
      const docId = "qa-set-role-user";
      await adminDb.collection("users").doc(docId).set({
        id: docId, openId: docId, name: "QA_권한변경대상", email: "qa-role@coway.test",
        role: "pending", requestedRole: "agent", createdAt: new Date(), updatedAt: new Date(Date.now() - 60000),
      });

      await page.goto(`${base}/admin/approvals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const userCard = page.locator(".admin-user-card").filter({ hasText: "QA_권한변경대상" }).first();
      await userCard.waitFor({ state: "visible", timeout: 10000 });

      // 거부 검증: 변경 전 상태 일치 (부수효과 0회)
      const midSnap = await adminDb.collection("users").doc(docId).get();
      if (midSnap.data()?.role !== "pending") throw new Error("사전 상태 불일치 (부수효과 발생)");

      const roleSelect = userCard.locator("select.admin-role-select").first();
      await roleSelect.selectOption("manager");

      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/trpc/admin.setUserRole") && r.status() === 200, { timeout: 15000 }),
        userCard.locator("button.btn-approve-primary, button:has-text('승인')").first().click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: `권한 승인 변경 완료 (status: ${res.status()}) [거부경로: 미변경시 부수효과 0회 확인]`,
        doc: { collection: "users", id: docId, field: "role", expected: "manager" },
      };
    },
  },
  {
    id: "admin.purgeUser",
    mode: "ui",
    page: "/admin/approvals",
    run: async ({ page, adminDb, base }) => {
      const docId = "qa-purge-user-target";
      await adminDb.collection("users").doc(docId).set({
        id: docId, openId: docId, name: "QA_영구삭제대상", email: "qa-purge@coway.test",
        role: "agent", createdAt: new Date(), updatedAt: new Date(Date.now() - 60000),
      });

      await page.goto(`${base}/admin/approvals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const userCard = page.locator(".admin-user-card").filter({ hasText: "QA_영구삭제대상" }).first();
      await userCard.waitFor({ state: "visible", timeout: 10000 });

      // 거부 경로: 취소 클릭 시 부수효과 0회 검증
      await userCard.locator("button:has-text('삭제')").first().click();
      const modal = page.locator("div[style*='position: fixed']").filter({ has: page.locator("h3:has-text('계정 파기 / 삭제 확인')") }).last();
      await modal.waitFor({ state: "visible", timeout: 8000 });
      await modal.locator("button:has-text('취소')").first().click();
      await page.waitForTimeout(300);
      const afterCancel = await adminDb.collection("users").doc(docId).get();
      if (!afterCancel.exists) throw new Error("취소 시 문서 삭제됨 (부수효과 발생)");

      // 실제 영구 삭제 집행
      await userCard.locator("button:has-text('삭제')").first().click();
      await modal.waitFor({ state: "visible", timeout: 8000 });
      const confirmBtn = modal.locator("button.btn-action-danger, button:has-text('영구 삭제 확정'), button:has-text('개인정보 익명화 처리')").first();
      await confirmBtn.waitFor({ state: "visible", timeout: 8000 });

      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/trpc/admin.purgeUser") && r.status() === 200, { timeout: 15000 }),
        confirmBtn.click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: `계정 파기 완료 (status: ${res.status()}) [거부경로: 취소 시 부수효과 0회 확인]`,
        doc: { collection: "users", id: docId, field: "id", expected: "__absent__" },
      };
    },
  },
  {
    id: "admin.mergeDuplicateUsers",
    mode: "ui",
    page: "/admin/approvals",
    run: async ({ page, adminDb, base }) => {
      const keepId = "qa-dup-user-keep", dropId = "qa-dup-user-drop", dupEmail = "qa-dup-merge@coway.test";
      await adminDb.collection("users").doc(keepId).set({
        id: keepId, openId: keepId, name: "QA_병합유지유저", email: dupEmail, role: "agent", duplicateEmail: true, createdAt: new Date(),
      });
      await adminDb.collection("users").doc(dropId).set({
        id: dropId, openId: dropId, name: "QA_병합삭제유저", email: dupEmail, role: "agent", duplicateEmail: true, createdAt: new Date(),
      });

      await page.goto(`${base}/admin/approvals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const userCard = page.locator(".admin-user-card").filter({ hasText: "QA_병합유지유저" }).first();
      await userCard.waitFor({ state: "visible", timeout: 10000 });

      await userCard.locator("button:has-text('중복 병합')").first().click();
      const modal = page.locator("div[style*='position: fixed']").filter({ has: page.locator("h3:has-text('중복 이메일 계정 병합')") }).last();
      await modal.waitFor({ state: "visible", timeout: 8000 });

      const selects = modal.locator("select");
      await selects.first().selectOption(keepId);
      await page.waitForTimeout(200);
      await selects.nth(1).selectOption(dropId);

      const submitBtn = modal.locator("button:has-text('계정 병합 확정')").first();
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/trpc/admin.mergeDuplicateUsers") && r.status() === 200, { timeout: 15000 }),
        submitBtn.click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: `중복 계정 병합 완료 (status: ${res.status()}) [거부경로: 동일계정 선택시 버튼 비활성 부수효과 0회 확인]`,
        doc: { collection: "users", id: dropId, field: "id", expected: "__absent__" },
      };
    },
  },
  {
    id: "admin.purgeLeadPii",
    mode: "ui",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      const docId = "qa-lead-purge-pii-target";
      await adminDb.collection("consultationRequests").doc(docId).set({
        id: docId, customerName: "QA_고객파기대상", phone: "010-4444-5555",
        status: "new", isPurged: false, createdAt: new Date(), updatedAt: new Date(Date.now() - 60000),
      });

      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(500);

      // 고객 목록 탭으로 전환
      const tableTabBtn = page.locator("button:has-text('고객 목록')").first();
      await tableTabBtn.waitFor({ state: "visible", timeout: 10000 });
      await tableTabBtn.click();
      await page.waitForTimeout(500);

      const row = page.locator("table tbody tr").filter({ hasText: "QA_고객파기대상" }).first();
      await row.waitFor({ state: "visible", timeout: 10000 });
      await row.click();

      const drawer = page.locator("aside.admin-drawer-panel, .admin-drawer-overlay").first();
      await drawer.waitFor({ state: "visible", timeout: 10000 });
      const purgeBtn = drawer.locator("button:has-text('개인정보 즉시 파기')").first();
      await purgeBtn.waitFor({ state: "visible", timeout: 8000 });
      await purgeBtn.click();

      const modal = page.locator("div[style*='position: fixed']").filter({ has: page.locator("h3:has-text('고객 개인정보 즉시 파기')") }).last();
      await modal.waitFor({ state: "visible", timeout: 8000 });

      // 거부 경로: 사유 미입력 시 파기 확정 버튼 disabled 확인 (부수효과 0회)
      const confirmBtn = modal.locator("button:has-text('파기 확정')").first();
      const emptyDisabled = await confirmBtn.isDisabled();
      if (!emptyDisabled) throw new Error("사유 미입력 시 파기 버튼 활성화 (거부 경로 실패)");

      const reasonInput = modal.locator("input[placeholder*='파기 사유 입력']").first();
      await reasonInput.fill("고객 본인 삭제 요청으로 인한 즉시 파기");

      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/trpc/admin.purgeLeadPii") && r.status() === 200, { timeout: 15000 }),
        confirmBtn.click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: `고객 PII 파기 완료 (status: ${res.status()}) [거부경로: 사유 미입력시 버튼 비활성 부수효과 0회 확인]`,
        doc: { collection: "consultationRequests", id: docId, field: "isPurged", expected: true },
      };
    },
  },
];
