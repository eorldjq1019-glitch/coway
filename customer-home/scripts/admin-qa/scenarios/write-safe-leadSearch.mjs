export default [
  {
    id: "leadSearch.saveFilter",
    mode: "ui",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const actorId = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";

      const tableTab = page.locator("button:has-text('고객 목록')").first();
      await tableTab.waitFor({ state: "visible", timeout: 10000 });
      await tableTab.click();

      const searchInp = page.locator("input[placeholder*='이름, 연락처'], input[placeholder*='검색']").first();
      await searchInp.waitFor({ state: "visible", timeout: 10000 });
      await searchInp.fill("QA");

      const bookmarkBtn = page.locator("button[title='필터 저장'], button:has-text('필터 저장')").first();
      await bookmarkBtn.waitFor({ state: "visible", timeout: 10000 });
      await bookmarkBtn.click();

      const nameInp = page.locator("input[placeholder*='필터 이름'], form input").first();
      await nameInp.waitFor({ state: "visible", timeout: 5000 });
      await nameInp.fill("QA_필터_01");

      const submitBtn = page.locator("form button[type='submit']").first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("leadSearch.saveFilter") && r.status() === 200,
          { timeout: 15000 }
        ),
        submitBtn.click(),
      ]);

      await page.waitForTimeout(500);
      const snap = await adminDb.collection("users").doc(actorId).collection("savedFilters").where("name", "==", "QA_필터_01").limit(1).get();
      const filterId = snap.empty ? "none" : snap.docs[0].id;
      return {
        ui: `필터 저장 완료 (status: ${res.status()})`,
        doc: { collection: `users/${actorId}/savedFilters`, id: filterId, field: "name", expected: "QA_필터_01" },
      };
    },
  },
];
